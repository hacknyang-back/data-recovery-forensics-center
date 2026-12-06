"""Background jobs: progress, cancel, interrupt-safe state, resume (for kinds that support it)."""
import json
import threading
import time
import traceback

from . import db

KINDS = {}  # kind -> fn(params, ctx) -> (result, provenance)
_stops: dict[int, threading.Event] = {}


def kind(name):
    def deco(fn):
        KINDS[name] = fn
        return fn
    return deco


class Ctx:
    def __init__(self, job_id):
        self.id = job_id
        self._last = 0.0

    def progress(self, p, msg=None):
        now = time.time()
        if now - self._last > 0.3 or p >= 1:  # throttle DB writes
            self._last = now
            db.ex("UPDATE jobs SET progress=?, message=COALESCE(?, message), updated=? WHERE id=?",
                  (round(p, 4), msg, now, self.id))

    def should_stop(self):
        return _stops[self.id].is_set()


def submit(kind_name, params, case_id=None):
    if kind_name not in KINDS:
        raise ValueError(f"unknown job kind {kind_name}")
    now = time.time()
    jid = db.ex("INSERT INTO jobs(case_id, kind, params, status, created, updated) VALUES(?,?,?,?,?,?)",
                (case_id, kind_name, json.dumps(params), "queued", now, now))
    db.audit(case_id, "job.submit", job=jid, kind=kind_name, params=params)
    _start(jid)
    return jid


def _start(jid):
    _stops[jid] = threading.Event()
    threading.Thread(target=_run, args=(jid,), daemon=True, name=f"dfc-job-{jid}").start()


def _run(jid):
    job = db.one("SELECT * FROM jobs WHERE id=?", (jid,))
    db.ex("UPDATE jobs SET status='running', updated=? WHERE id=?", (time.time(), jid))
    try:
        result, prov = KINDS[job["kind"]](json.loads(job["params"]), Ctx(jid))
        status = "cancelled" if _stops[jid].is_set() else "done"
        db.ex("UPDATE jobs SET status=?, progress=?, result=?, provenance=?, updated=? WHERE id=?",
              (status, 1.0 if status == "done" else None, json.dumps(result, default=str), json.dumps(prov),
               time.time(), jid))
    except Exception as e:  # failure reason is shown to the user, never swallowed
        db.ex("UPDATE jobs SET status='failed', message=?, updated=? WHERE id=?",
              (f"{type(e).__name__}: {e}", time.time(), jid))
        traceback.print_exc()
    db.audit(job["case_id"], "job.finish", job=jid, kind=job["kind"])


def cancel(jid):
    if jid in _stops:
        _stops[jid].set()


def resume(jid):
    job = db.one("SELECT * FROM jobs WHERE id=?", (jid,))
    if job and job["status"] in ("interrupted", "cancelled", "failed"):
        db.ex("UPDATE jobs SET status='queued', message='resumed' WHERE id=?", (jid,))
        _start(jid)
    return jid


def recover_after_restart():
    """Jobs that were running when the process died become 'interrupted' (resumable), never silently lost."""
    db.ex("UPDATE jobs SET status='interrupted', message='process restarted' WHERE status IN ('running','queued')")


def get(jid):
    j = db.one("SELECT * FROM jobs WHERE id=?", (jid,))
    if j:
        for k in ("params", "result", "provenance"):
            j[k] = json.loads(j[k]) if j[k] else None
    return j


def wait(jid, timeout=120):
    end = time.time() + timeout
    while time.time() < end:
        j = get(jid)
        if j["status"] not in ("queued", "running"):
            return j
        time.sleep(0.1)
    raise TimeoutError(jid)
