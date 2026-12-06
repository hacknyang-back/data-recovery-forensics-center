"""CLI: python -m dfc serve | engines | lab build <id> | lab list | accuracy"""
import argparse
import json

from . import config


def main():
    ap = argparse.ArgumentParser(prog="dfc")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("serve")
    sub.add_parser("engines")
    sub.add_parser("accuracy", help="recovery accuracy vs. every lab manifest")
    lab = sub.add_parser("lab")
    lab.add_argument("action", choices=["list", "build"])
    lab.add_argument("id", nargs="?")
    a = ap.parse_args()
    if a.cmd == "serve":
        import uvicorn
        uvicorn.run("dfc.api:app", host=config.HOST, port=config.PORT)
    elif a.cmd == "engines":
        from . import engines
        for e in engines.all_engines():
            print(f"{'OK ' if e['available'] else '-- '} {e['name']:<28} {e['version'] or e['install']}")
    elif a.cmd == "lab":
        from . import labfactory
        if a.action == "list":
            for r in labfactory.list_recipes():
                print(r["id"], r["seed"], r["title"]["ko"])
        else:
            p, m = labfactory.build(labfactory.load_recipe(a.id))
            print(p, m["image_sha256"])
    elif a.cmd == "accuracy":
        from .accuracy import run
        print(json.dumps(run(), indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
