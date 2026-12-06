"""Build or verify the persistable Relate topology from the browser fixture."""
import argparse, json, subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
import relate

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "docs" / "topology.rl"
QUERY = """MATCH p=(s:Asset {kind:'source'})-[:FEEDS*1..7]->(t:Asset {kind:'load'})
WHERE none(r IN relationships(p) WHERE r.edge IN $open)
RETURN s.id AS source,t.id AS load,[n IN nodes(p) | n.id] AS path"""

def fixture():
    return json.loads(subprocess.check_output(
        ["node","--input-type=module","-e","import {assets,lines,baselineOpen} from './docs/grid.js'; console.log(JSON.stringify({assets,lines,baselineOpen}))"],
        cwd=ROOT,text=True))

def verify():
    data = fixture()
    with_read = relate.connect(str(TARGET),read_only=True)
    try:
        edges = {(r["a"],r["b"],r["id"]) for r in with_read.execute("MATCH (a:Asset)-[e:FEEDS]->(b:Asset) RETURN a.id AS a,b.id AS b,e.edge AS id")}
        expected = {(e["from"],e["to"],e["id"]) for e in data["lines"]}
        assert edges == expected
        count = with_read.execute("MATCH (n:Asset) RETURN count(n) AS n").single()["n"]
        assert count == len(data["assets"])
        routes = list(with_read.execute(QUERY,{"open":["utility", "lab-branch", *data["baselineOpen"]]}))
        assert not any(r["source"]=="grid" or r["load"]=="lab" for r in routes)
        assert any(r["source"]=="bess" and r["load"]=="shop" for r in routes)
        alternate = list(with_read.execute(QUERY, {"open":["utility", "lab-branch", "civic-feed"]}))
        assert any(r["source"]=="bess" and r["load"]=="lab" and list(r["path"])==["bess","bus","health","civic","tech","lab"] for r in alternate)
        port = list(with_read.execute(QUERY, {"open":["utility", "feed-coast"]}))
        assert any(r["source"]=="pv" and r["load"]=="dock" and list(r["path"])==["pv","bus","north","coast","dock"] for r in port)
        print(f"{count} assets · {len(edges)} links · isolation and connected-load cases verified")
    finally:
        with_read.close()

def build():
    data = fixture()
    with TemporaryDirectory(dir=TARGET.parent) as temp:
        output = Path(temp) / "topology.rl"
        db = relate.connect(str(output))
        try:
            for a in data["assets"]:
                db.execute("CREATE (:Asset {id:$id,name:$name,kind:$kind})", {k:a[k] for k in ("id","name","kind")})
            for e in data["lines"]:
                db.execute("MATCH (a:Asset {id:$from}), (b:Asset {id:$to}) CREATE (a)-[:FEEDS {edge:$id}]->(b)", e)
        finally:
            db.close()
        output.chmod(0o644)
        output.replace(TARGET)
    verify()

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action",choices=["build","verify"])
    args=parser.parse_args()
    (build if args.action=="build" else verify)()
