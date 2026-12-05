"""Independent Icecast availability history. Standard library only; no audio playback."""
import argparse
import copy
import json
from datetime import datetime, timezone
from pathlib import Path
import time
from urllib.parse import urlparse
from urllib.request import Request, urlopen

STATUS_URL = 'https://icecast.projects.cavi.au.dk/status-json.xsl'
MOUNTS = {'a': '/lydsata', 'b': '/lydsatb', 'c': '/lydsatc'}


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00', 'Z')


def availability(payload):
    stats = payload.get('icestats') if isinstance(payload, dict) else None
    if not isinstance(stats, dict) or not stats.get('server_id'):
        raise ValueError('Invalid Icecast status response')
    sources = stats.get('source') or []
    if isinstance(sources, dict):
        sources = [sources]
    if not isinstance(sources, list):
        raise ValueError('Invalid stream list')
    mounts = set()
    for source in sources:
        if not isinstance(source, dict) or not isinstance(source.get('listenurl'), str):
            raise ValueError('Invalid stream address')
        url = urlparse(source['listenurl'])
        if not url.scheme or not url.netloc:
            raise ValueError('Invalid stream address')
        mounts.add(url.path)
    return {key: mount in mounts for key, mount in MOUNTS.items()}


def update(previous, online, checked_at, error=None):
    if previous is not None and (previous.get('version') != 1 or
            set(previous.get('satellites', {})) != set(MOUNTS) or
            not isinstance(previous.get('events'), list)):
        raise ValueError('Refusing to overwrite an invalid existing log')
    result = copy.deepcopy(previous) if previous is not None else {
        'version': 1, 'started_at': checked_at, 'interval_minutes': 60,
        'last_successful_check_at': None,
        'satellites': {key: {'online': None, 'since': None, 'offline_since': None} for key in MOUNTS},
        'events': []
    }
    result['interval_minutes'] = 60
    result['last_checked_at'] = checked_at
    result['check_error'] = error
    if error:
        return result
    if not isinstance(online, dict) or set(online) != set(MOUNTS) or any(type(v) is not bool for v in online.values()):
        raise ValueError('Invalid availability result')
    for key in MOUNTS:
        satellite = result['satellites'][key]
        old = satellite['online']
        new = online[key]
        if old is None:
            # Establish a baseline; an existing outage has no known start time.
            satellite.update(online=new, since=checked_at, offline_since=None)
        elif old != new:
            duration = None
            if new and satellite['offline_since']:
                duration = max(0, int((datetime.fromisoformat(checked_at.replace('Z', '+00:00')) -
                                      datetime.fromisoformat(satellite['offline_since'].replace('Z', '+00:00'))).total_seconds()))
            result['events'].insert(0, {
                'satellite': key, 'online': new, 'detected_at': checked_at,
                'previous_check_at': result['last_successful_check_at'],
                'outage_seconds': duration
            })
            satellite.update(online=new, since=checked_at, offline_since=None if new else checked_at)
    result['last_successful_check_at'] = checked_at
    return result


def fetch_availability():
    for attempt in range(3):
        try:
            request = Request(STATUS_URL, headers={'User-Agent': 'AU-Sound-Satellites-Monitor/1.0', 'Accept': 'application/json'})
            with urlopen(request, timeout=20) as response:
                raw = response.read(2_000_001)
            if len(raw) > 2_000_000:
                raise ValueError('Unexpectedly large status response')
            return availability(json.loads(raw))
        except Exception:
            if attempt == 2:
                raise
            time.sleep(5)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--file', required=True)
    args = parser.parse_args()
    path = Path(args.file)
    previous = json.loads(path.read_text()) if path.exists() else None
    try:
        online = fetch_availability()
        error = None
    except Exception:
        online = None
        error = 'Could not verify the stream server after three attempts. Last known satellite states are retained.'
    result = update(previous, online, timestamp(), error)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(result, indent=2) + '\n')
    temporary.replace(path)
    print('Saved check:', result['last_checked_at'], 'Status:', 'unverified' if error else 'verified', 'Events:', len(result['events']))


if __name__ == '__main__':
    main()
