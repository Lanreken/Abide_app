"""Integration scanner for Abide app frontend/backend/AI service wiring.

Run from repo root with:
    python integration_scan.py

This script detects:
- Backend API routes
- AI/ML service routes
- Frontend API calls and external bible API usage
- Notification toggle wiring in frontend screens
- Missing sermon frontend API support
"""

import os
import re
from pathlib import Path
from typing import Dict, List, Tuple

ROOT = Path(__file__).resolve().parent
BACKEND_API_DIR = ROOT / 'Backend' / 'src' / 'api'
AI_ML_API_DIR = ROOT / 'ai-ml-service' / 'src' / 'api'
FRONTEND_API_DIR = ROOT / 'Frontend' / 'src' / 'api'
FRONTEND_SRC_DIR = ROOT / 'Frontend' / 'src'

ROUTE_RE = re.compile(r"@router\.(get|post|put|delete|patch)\(\s*(['\"])(.*?)\2")
API_CLIENT_RE = re.compile(r"apiClient\.(get|post|put|delete)\(\s*['\"](.*?)['\"]")
AXIOS_URL_RE = re.compile(r"(?:axios|apiClient)\.(get|post|put|delete)\(\s*['\"](.*?)['\"]")
NOTIFICATION_LIBS = re.compile(r"expo-notifications|notifee|react-native-push-notification|PushNotification|Notifications")


def read_text(path: Path) -> str:
    try:
        return path.read_text(encoding='utf-8', errors='ignore')
    except Exception:
        return ''


def scan_routes(directory: Path) -> Dict[str, List[Tuple[str, str]]]:
    routes = {}
    for path in sorted(directory.glob('*.py')):
        text = read_text(path)
        matches = ROUTE_RE.findall(text)
        if matches:
            routes[path.name] = [(method.upper(), route) for method, _, route in matches]
    return routes


def scan_frontend_api_calls(directory: Path) -> Dict[str, List[Tuple[str, str]]]:
    calls = {}
    for path in sorted(directory.glob('*.ts')):
        text = read_text(path)
        matches = API_CLIENT_RE.findall(text)
        if matches:
            calls[path.name] = [(method.upper(), route) for method, route in matches]
    return calls


def scan_text_matches(directory: Path, pattern: re.Pattern) -> Dict[str, List[str]]:
    results = {}
    for path in sorted(directory.rglob('*.*')):
        if path.suffix.lower() not in {'.ts', '.tsx', '.js', '.jsx', '.py'}:
            continue
        text = read_text(path)
        matches = pattern.findall(text)
        if matches:
            if isinstance(matches[0], tuple):
                matches = [' '.join(match).strip() for match in matches]
            else:
                matches = [match for match in matches]
            results[str(path.relative_to(ROOT))] = sorted(set(matches))
    return results


def main() -> None:
    print('Abide App Integration Scan Report')
    print('====================================')
    print()

    backend_routes = scan_routes(BACKEND_API_DIR)
    ai_ml_routes = scan_routes(AI_ML_API_DIR)
    frontend_api_calls = scan_frontend_api_calls(FRONTEND_API_DIR)
    exterior_bible_uses = scan_text_matches(FRONTEND_SRC_DIR, re.compile(r"bible-api\.com|/api/bible/verse|/api/bible/versions|/api/bible/references|/api/text/references|/api/text/check"))
    notification_libraries = scan_text_matches(FRONTEND_SRC_DIR, NOTIFICATION_LIBS)
    profile_switches = scan_text_matches(FRONTEND_SRC_DIR, re.compile(r"onValueChange\s*=\s*\{([^}]+)\}|Switch[^>]+value\s*=\s*\{([^}]+)\}"))

    print('Backend API route summary:')
    for filename, endpoints in backend_routes.items():
        print(f'  {filename}')
        for method, route in endpoints:
            print(f'    {method:6} {route}')
    print()

    print('AI/ML service route summary:')
    for filename, endpoints in ai_ml_routes.items():
        print(f'  {filename}')
        for method, route in endpoints:
            print(f'    {method:6} {route}')
    print()

    print('Frontend API file usage:')
    for filename, calls in frontend_api_calls.items():
        print(f'  {filename}')
        for method, route in calls:
            print(f'    {method:6} {route}')
    print()

    print('Frontend direct or proxy Bible API usage:')
    for filename, matches in exterior_bible_uses.items():
        print(f'  {filename}')
        for item in matches:
            print(f'    {item}')
    print()

    print('Notification-related patterns in frontend:')
    for filename, matches in notification_libraries.items():
        print(f'  {filename}')
        for item in matches:
            print(f'    {item}')
    if not notification_libraries:
        print('  No notification library imports or usage detected in frontend source.')
    print()

    print('Switch and onValueChange usage in frontend:')
    for filename, matches in profile_switches.items():
        print(f'  {filename}')
        for item in matches:
            print(f'    {item}')
    print()

    print('Potential missing frontend API coverage:')
    expected_backend_endpoints = {
        '/api/sermons',
        '/api/bible/books',
        '/api/bible/versions',
        '/api/bible/references',
        '/api/bible/verse',
        '/api/bible/chapter',
        '/api/text/references',
        '/api/text/check',
    }
    used_endpoints = set()
    for calls in frontend_api_calls.values():
        used_endpoints |= {route for _, route in calls if route.startswith('/api/')}

    print('  Expected backend endpoints to be used by frontend:')
    for endpoint in sorted(expected_backend_endpoints):
        status = 'USED' if endpoint in used_endpoints else 'MISSING'
        print(f'    {status:8} {endpoint}')
    print()

    print('Summary notes:')
    if '/api/sermons' not in used_endpoints:
        print('  - Sermon backend routes exist, but frontend does not call /api/sermons yet.')
    if '/api/bible/verse' not in used_endpoints or '/api/bible/versions' not in used_endpoints:
        print('  - Frontend is not using backend Bible endpoints; direct bible-api.com access may bypass backend support.')
    if '/api/text/references' not in used_endpoints:
        print('  - Frontend is not using backend reference-detection endpoint.')
    if not notification_libraries:
        print('  - No frontend notification library usage found; on-screen notification support appears absent.')
    if profile_switches:
        print('  - Switch inputs are present, but review whether onValueChange handlers are connected to actual backend state.')
    print('  - This scan is a best-effort heuristic based on source usage patterns.')


if __name__ == '__main__':
    main()
