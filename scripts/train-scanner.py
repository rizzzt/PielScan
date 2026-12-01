"""Train an experimental MobileNetV3 Small wound classifier on Mendeley hsj38fwnvr.2."""
import argparse
from collections import defaultdict
import hashlib
import io
import json
from pathlib import Path
import re
from zipfile import ZipFile

import numpy as np
from PIL import Image
import torch
from torch import nn
from torchvision.models import mobilenet_v3_small

SIZE = 160
MEAN = torch.tensor([.485, .456, .406]).view(1, 3, 1, 1)
STD = torch.tensor([.229, .224, .225]).view(1, 3, 1, 1)
RNG = np.random.default_rng(3481)


def load_images(archive):
    subsets = defaultdict(list)
    seen = set()
    with ZipFile(archive) as outer:
        with ZipFile(io.BytesIO(outer.read(outer.namelist()[0]))) as inner:
            for name in sorted(inner.namelist()):
                folder, _, basename = name.partition("/")
                if folder not in ("Nomal", "wound_main") or not basename.lower().endswith(".jpg"):
                    continue
                raw = inner.read(name)
                digest = hashlib.sha256(raw).digest()
                if digest in seen:
                    continue
                seen.add(digest)
                label = int(folder == "wound_main")
                prefix, index = re.match(r"(.*?)(\d+)\.jpg$", basename, re.I).groups()
                bucket = (int(index) - 1) // 32
                with Image.open(io.BytesIO(raw)) as source:
                    image = source.convert("RGB")
                    gray = np.asarray(image.convert("L").resize((9, 8), Image.Resampling.LANCZOS))
                    bits = np.packbits((gray[:, 1:] > gray[:, :-1]).reshape(-1))
                    signature = int.from_bytes(bits, "little")
                    width, height = image.size
                    side = min(width, height)
                    left, top = (width - side) // 2, (height - side) // 2
                    square = image.crop((left, top, left + side, top + side))
                    pixels = np.asarray(square.resize((SIZE, SIZE), Image.Resampling.BILINEAR))
                    item = (label, signature, pixels, name)
                    subsets[(folder, prefix, bucket)].append(item)
    partitions = [[], [], []]
    series = defaultdict(list)
    for key, items in sorted(subsets.items()):
        series[key[:2]].append(items)
    for groups in series.values():
        for rank, group_index in enumerate(RNG.permutation(len(groups))):
            fraction = rank / len(groups)
            partition = 2 if fraction < .16 else 1 if fraction < .32 else 0
            partitions[partition].extend(groups[group_index])
    # Keep evaluation partitions disjoint for exact and near-identical images.
    held_out = []
    for idx in (2, 1, 0):
        hashes = np.asarray(held_out, dtype=np.uint64)
        partitions[idx] = [row for row in partitions[idx]
                           if not np.any(np.bitwise_count(hashes ^ np.uint64(row[1])) <= 5)]
        held_out.extend(row[1] for row in partitions[idx])
    return partitions


class WoundNet(nn.Module):
    def __init__(self, weights):
        super().__init__()
        base = mobilenet_v3_small()
        base.load_state_dict(torch.load(weights, map_location="cpu", weights_only=True))
        self.features = base.features.requires_grad_(False)
        self.head = nn.Linear(576, 1)
        self.register_buffer("centers", torch.zeros(2, 576))

    def embed(self, x):
        return self.features(x).mean(dim=(2, 3))

    def forward(self, x):
        vector = self.embed(x)
        probability = self.head(vector).sigmoid().squeeze(1)
        similarity = nn.functional.normalize(vector) @ self.centers.T
        return probability, similarity


def inputs(rows):
    return torch.from_numpy(np.stack([row[2] for row in rows])).permute(0, 3, 1, 2)


@torch.inference_mode()
def embed(net, rows):
    return torch.cat([net.embed((batch.float() / 255 - MEAN) / STD) for batch in inputs(rows).split(48)])


def labels(rows):
    return torch.tensor([row[0] for row in rows])


def quality(pixels):
    gray = pixels @ np.array([.299, .587, .114])
    center = gray[1:-1, 1:-1]
    laplace = 4 * center - gray[:-2, 1:-1] - gray[2:, 1:-1] - gray[1:-1, :-2] - gray[1:-1, 2:]
    return gray.mean() >= 35 and gray.mean() <= 230 and np.mean(laplace ** 2) >= 16


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("dataset", type=Path)
    parser.add_argument("weights", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    torch.manual_seed(3481)
    torch.set_num_threads(5)
    train, validation, test = load_images(args.dataset)
    net = WoundNet(args.weights).eval()
    print("Splits", [len(p) for p in (train, validation, test)], flush=True)
    train_x, val_x, test_x = (embed(net, p) for p in (train, validation, test))
    train_y, val_y, test_y = (labels(p) for p in (train, validation, test))
    print("Features extracted", flush=True)
    optimizer = torch.optim.AdamW(net.head.parameters(), lr=.005)
    for _ in range(30):
        for batch in torch.randperm(len(train_x)).split(128):
            loss = nn.functional.binary_cross_entropy_with_logits(
                net.head(train_x[batch]).flatten(), train_y[batch].float())
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
    with torch.no_grad():
        net.centers.copy_(nn.functional.normalize(torch.stack([
            nn.functional.normalize(train_x[train_y == label]).mean(0) for label in (0, 1)
        ])))
        val_similarity = (nn.functional.normalize(val_x) @ net.centers.T).max(1).values
        floor = float(torch.quantile(val_similarity, .05))
        test_scores = net.head(test_x).flatten().sigmoid()
        test_similarity = (nn.functional.normalize(test_x) @ net.centers.T).max(1).values
        passed_quality = torch.tensor([quality(row[2]) for row in test])
        accepted = ((test_scores <= .2) | (test_scores >= .8)) & (test_similarity >= floor) & passed_quality
        positive = test_scores >= .5
        actual = test_y == 1
        def counts(mask):
            tp, tn, fp, fn = [int(x.sum()) for x in (
                mask & actual & positive, mask & ~actual & ~positive,
                mask & ~actual & positive, mask & actual & ~positive)]
            return dict(tp=tp, tn=tn, fp=fp, fn=fn, sensitivity=tp/(tp+fn),
                        specificity=tn/(tn+fp), f1=2*tp/(2*tp+fp+fn))
        metrics = dict(splits=[len(p) for p in (train, validation, test)],
                       test_by_class=[int((test_y == c).sum()) for c in (0, 1)],
                       threshold=.8, similarityFloor=floor, accepted=int(accepted.sum()),
                       rejected=int((~accepted).sum()), rejected_wounds=int((~accepted & actual).sum()),
                       all_binary=counts(torch.ones_like(accepted)), accepted_only=counts(accepted))
    args.output.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(net, torch.zeros((1, 3, SIZE, SIZE)), str(args.output / "pielscan-v1.onnx"),
                      input_names=["image"], output_names=["score", "similarity"], opset_version=17,
                      dynamo=False, external_data=False)
    (args.output / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
