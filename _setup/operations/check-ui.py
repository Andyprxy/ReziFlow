"""From the release checkout run this file with Python Playwright and Chromium installed."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import json
import os
import shutil
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
site = "http://127.0.0.1:" + str(server.server_port)
rows, errors, attempts = {}, [], []
state = {"mode":"ok"}
def route_request(route):
    request = route.request
    url = urlsplit(request.url)
    if request.url.startswith(site + "/"):
        return route.continue_()
    # Never forward remote requests, including OPTIONS and unknown endpoints.
    if url.hostname != "engine.automania.cloud":
        return route.abort()
    path = url.path.rsplit("/",1)[-1]
    residence = path.split("-")[0]
    headers = {"Access-Control-Allow-Origin":site, "Access-Control-Allow-Headers":"Content-Type,X-Phumelela-Key", "Cache-Control":"no-store"}
    def reply(code, body): route.fulfill(status=code, headers=headers, json=body)
    if request.method == "OPTIONS": return reply(200, {})
    if path in ("phumelela-2027-check-in","ekaya-2027-check-in") and request.method=="POST":
        body = request.post_data_json
        assert body["residence"] == residence and "deviceId" not in body
        sid = body["submissionId"]
        attempts.append(sid)
        if state["mode"] == "wrong":
            return reply(200, {"ok":True,"submissionId":"wrong"})
        if sid in rows: assert body == rows[sid]
        rows[sid] = body
        if state["mode"] == "lost": return route.abort()
        return reply(200, {"ok":True,"submissionId":sid})
    if request.method=="GET" and path.endswith("-responses"):
        scopes = ["ekaya","phumelela"] if residence=="residences" else [residence]
        if request.headers.get("x-phumelela-key") != ("local-multi" if residence=="residences" else "local-"+residence):
            return reply(403,{})
        return reply(200, {"ok":True, "intakeYear":2027, "permittedResidences":scopes, "responses":[r for r in rows.values() if r["residence"] in scopes]})
    raise AssertionError("Unexpected external request")
def fill(page, number, returning):
    for field,value in {"firstName":"Fixture","lastName":str(number),"email":"fixture"+str(number)+"@example.invalid","room":"TEST","phone":"+27100000000"}.items():
        page.locator("#"+field).fill(value)
    page.locator("#gender").select_option("Female")
    page.locator("#continue").click()
    page.locator('[name=returning][value='+returning+']').check()
    page.locator("#continue").click()
    if returning == "yes":
        page.locator('[name=reservation][value=not_applied]').check()
    else:
        page.locator("#reason").select_option("Other")
        page.locator("#reasonDetail").fill("Isolated fixture.")
with sync_playwright() as pw:
    chrome=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM") or shutil.which("chromium") or None,args=["--no-sandbox"])
    ctx=chrome.new_context(service_workers="block")
    ctx.route("**/*", route_request)
    page=ctx.new_page()
    page.on("pageerror",lambda e: errors.append(str(e)))
    for residence in ["ekaya","phumelela"]:
        page.goto(site+"/"+residence+"/students/")
        expect(page.locator("#residence")).to_have_value(residence)
        page.evaluate("""async () => {
          localStorage.setItem('rezflow-2027-complete','old');
          await new Promise((resolve,reject) => {
            const r=indexedDB.open('rezflow-resident-check-in',1);
            r.onupgradeneeded=()=>r.result.createObjectStore('intake');
            r.onsuccess=()=>{const db=r.result, t=db.transaction('intake','readwrite');
              t.objectStore('intake').put({recorded:true},'receipt-2027');t.oncomplete=()=>{db.close();resolve()};};
          });
        }""")
        page.reload()
        fill(page, len(rows)+1, "yes")
        state["mode"]="wrong"
        page.locator("#continue").click()
        expect(page.locator("#form-error")).to_be_visible()
        expect(page.locator("#complete")).to_be_hidden()
        first=attempts[-1]
        state["mode"]="lost"
        page.locator("#continue").click()
        expect(page.locator("#form-error")).to_be_visible()
        page.reload()
        expect(page.locator("#firstName")).to_have_value("Fixture")
        expect(page.locator("#step-label")).to_have_text("Step 3 of 3")
        state["mode"]="ok"
        page.locator("#continue").click()
        expect(page.locator("#complete")).to_be_visible()
        assert attempts[-3:]==[first]*3
        expect(page.locator("#apply-link")).to_be_visible()
        page.locator("#capture-another").click()
        expect(page.locator("#firstName")).to_have_value("")
        expect(page.locator("#reasonDetail")).to_have_value("")
        assert not page.locator('[name=returning]:checked').count()
        assert not page.evaluate("sessionStorage.getItem('rezflow-2027-attempt-"+residence+"')")
        fill(page,len(rows)+1,"no")
        page.locator("#continue").click()
        expect(page.locator("#complete")).to_be_visible()
        assert attempts[-1] != first
    assert len(rows)==4
    for residence in ["ekaya","phumelela"]:
        page.goto(site+"/"+residence+"/admin/")
        expect(page.locator("#staff-key")).to_be_visible()
        page.locator("#staff-key").fill("wrong")
        page.locator("#sign-in").click()
        expect(page.locator("#access-error")).to_contain_text("denied")
        expect(page.locator("#workspace")).to_be_hidden()
        page.locator("#staff-key").fill("local-"+residence)
        page.locator("#sign-in").click()
        expect(page.locator("#workspace")).to_be_visible()
        expect(page.locator("#report-residence")).to_have_value(residence)
        assert page.locator('#report-residence option[value=all]').is_disabled()
        page.locator("#all-logs").click()
        expect(page.locator("#log-count")).to_contain_text("2 matching responses")
        page.locator("#sign-out").click()
        page.locator("#multi-access").check()
        page.locator("#staff-key").fill("local-"+residence)
        page.locator("#sign-in").click()
        expect(page.locator("#access-error")).to_contain_text("denied")
        page.locator("#multi-access").check()
        page.locator("#staff-key").fill("local-multi")
        page.locator("#sign-in").click()
        expect(page.locator("#workspace")).to_be_visible()
        expect(page.locator("#report-residence")).to_have_value(residence)
        page.locator("#all-logs").click()
        expect(page.locator("#log-count")).to_contain_text("4 matching responses")
        page.locator("#sign-out").click()
        page.locator("#preview").click()
        expect(page.locator("#source-label")).to_have_text("Sample data")
        page.locator("#sign-out").click()
        expect(page.locator("#workspace")).to_be_hidden()
    page.goto(site+"/ekaya/students/")
    page.locator("#firstName").fill("Handoff")
    page.locator("#residence").select_option("phumelela")
    page.wait_for_url(site+"/phumelela/students/")
    expect(page.locator("#firstName")).to_have_value("Handoff")
    assert "phumelela-wordmark" in page.locator("header .brand img").get_attribute("src")
    page.locator("#residence").select_option("ekaya")
    page.wait_for_url(site+"/ekaya/students/")
    expect(page.locator("#firstName")).to_have_value("Handoff")
    assert "ekaya-wordmark" in page.locator("header .brand img").get_attribute("src")
    assert not errors, errors
    chrome.close()
server.shutdown()
print("PASS: 4 distinct responses, 2 scoped staff keys, 2 multi-residence views, failures/retries, reset, legacy locks, switch in both directions.")
