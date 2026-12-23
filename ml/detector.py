"""Long-running helper process started by the Node server.

Node writes one JSON request per line to stdin and reads one JSON answer per
line from stdout. Staying alive avoids importing scikit-learn for every check.
"""

import json
import sys

from models import analyse


def main():
    for line in sys.stdin:
        request = json.loads(line)
        try:
            answer = analyse(request["history"], request["point"])
        except Exception as error:  # one bad request must not stop the process
            answer = {"error": str(error)}
        print(json.dumps({"id": request["id"], **answer}), flush=True)


if __name__ == "__main__":
    main()
