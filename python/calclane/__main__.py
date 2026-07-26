"""CLI: `calclane` / `python -m calclane`."""

from __future__ import annotations

import argparse
import json
import sys

from . import __version__
from .client import CalcLaneClient, CalcLaneError


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(
        prog="calclane",
        description="CalcLane — calculator for agents (Talocode)",
    )
    parser.add_argument("--version", action="version", version=__version__)
    parser.add_argument("--base-url", default=None)
    parser.add_argument("--api-key", default=None)
    parser.add_argument(
        "--remote",
        action="store_true",
        help="Use hosted API at TALOCODE_BASE_URL",
    )
    sub = parser.add_subparsers(dest="command")

    sub.add_parser("health")
    sub.add_parser("pricing")
    sub.add_parser("capabilities")

    ev = sub.add_parser("eval", aliases=["evaluate"], help="Evaluate expression")
    ev.add_argument("expression", nargs="?", default=None)
    ev.add_argument("-e", "--expr", dest="expr", default=None)
    ev.add_argument("--mode", choices=["standard", "scientific"], default="scientific")
    ev.add_argument("--angle", choices=["deg", "rad", "grad"], default="deg")

    args = parser.parse_args(argv)
    if not args.command:
        parser.print_help()
        sys.exit(1)

    client = CalcLaneClient(
        api_key=args.api_key,
        base_url=args.base_url,
        prefer_local=not args.remote,
    )

    try:
        if args.command == "health":
            result = client.health(remote=args.remote)
        elif args.command == "pricing":
            result = client.pricing(remote=args.remote)
        elif args.command == "capabilities":
            result = client.capabilities(remote=args.remote)
        elif args.command in ("eval", "evaluate"):
            expression = args.expression or args.expr
            if not expression:
                print("expression required", file=sys.stderr)
                sys.exit(1)
            result = client.evaluate(
                expression,
                mode=args.mode,
                angle=args.angle,
                remote=args.remote,
            )
            if not result.get("ok"):
                print(json.dumps(result, indent=2))
                sys.exit(2)
        else:
            print(f"Unknown command: {args.command}", file=sys.stderr)
            sys.exit(1)
        print(json.dumps(result, indent=2))
    except CalcLaneError as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
