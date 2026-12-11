import json, urllib.request, sys

TOK = "sbp_fc2c09274d4df562fd2249cc730faf17e0d28c06"
URL = "https://api.supabase.com/v1/projects/rartqeehwlaonuwibrzf/database/query"

def q(sql):
    body = json.dumps({"query": sql}).encode()
    req = urllib.request.Request(URL, data=body, method="POST")
    req.add_header("Authorization", "Bearer " + TOK)
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return {"error": e.code, "body": e.read().decode()[:500]}

if __name__ == "__main__":
    print(json.dumps(q(sys.argv[1]), indent=1))
