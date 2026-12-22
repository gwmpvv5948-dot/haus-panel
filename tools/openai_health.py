"""Aggregate OpenAI organization totals for HA Health. No credentials in output."""
import json
from datetime import datetime, timezone, timedelta
from collections import Counter
import requests
import yaml


def collect():
    with open('/config/secrets.yaml') as stream:
        key = yaml.safe_load(stream)['openai_admin_api_key']
    now = datetime.now(timezone.utc)
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month = today.replace(day=1)
    start = min(month, today - timedelta(days=29))
    days = (today - start).days + 1

    def buckets(endpoint, **params):
        params.update(start_time=int(start.timestamp()), bucket_width='1d', limit=days)
        for _ in range(4):
            response = requests.get('https://api.openai.com/v1/organization/' + endpoint,
                                    headers={'Authorization': 'Bearer ' + key},
                                    params=params, timeout=(3, 8), allow_redirects=False)
            response.raise_for_status()
            page = response.json()
            yield from page['data']
            if not page.get('has_more'):
                return
            params['page'] = page['next_page']
        raise ValueError()

    costs = {}
    for bucket in buckets('costs'):
        total = 0
        for row in bucket['results']:
            amount = row['amount']
            if amount['currency'].lower() != 'usd':
                raise ValueError()
            total += float(amount['value'])
        costs[bucket['start_time']] = total
    values = [costs[int(start.timestamp()) + i * 86400] for i in range(days)]
    models = {}
    for bucket in buckets('usage/completions', group_by='model'):
        if bucket['start_time'] < month.timestamp():
            continue
        for row in bucket['results']:
            stats = models.setdefault(row['model'] or 'Sonstige', Counter())
            stats['calls'] += row['num_model_requests']
            stats['tokens'] += row['input_tokens'] + row['output_tokens']
    spent = sum(values[-now.day:])
    following = (month + timedelta(days=32)).replace(day=1)
    estimate = spent * (following - month) / (now - month) if now-month >= timedelta(days=1) else None
    scale = max(max(values[-30:]), 0.000001)
    return dict(month=round(spent, 6), today=values[-1], yesterday=values[-2],
                estimate=round(estimate, 4) if estimate is not None else None,
                updated=now.isoformat(), models=models,
                calls=sum(m['calls'] for m in models.values()),
                tokens=sum(m['tokens'] for m in models.values()),
                history=[dict(day=(today-timedelta(days=i)).strftime('%d.%m.'),
                              usd=round(values[-1-i], 6),
                              bar='▰'*max(int(values[-1-i]>0),round(12*values[-1-i]/scale)))
                         for i in range(30)])


if __name__ == '__main__':
    try:
        print(json.dumps(collect()))
    except Exception:
        raise SystemExit('OpenAI Health: Abruf fehlgeschlagen') from None
