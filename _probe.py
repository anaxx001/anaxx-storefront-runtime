import json, os, urllib.request, sys

REST = "https://rartqeehwlaonuwibrzf.supabase.co/rest/v1"

def get(path, key):
    req = urllib.request.Request(f"{REST}/{path}")
    req.add_header("apikey", key)
    req.add_header("Authorization", "Bearer " + key)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:300]

key = open(".preview-key.local").read().strip()
print("key parts:", len(key.split(".")), "len", len(key))
print("SERVICE stores:", get("stores?select=slug,status,tier&limit=3", key)[0])
print("SERVICE draft:", get("stores?select=slug,status,tier,whatsapp_number&slug=eq.priscofresh-test-2026-12", key))
print("SERVICE draft products:", get("store_products?select=id&limit=3&store_id=eq.4393a136-717f-4179-afb0-6e7b667f66a6", key)[0])
