import json
import sys
from pathlib import Path
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from builder_tutor import builder_reply


def test_builder_context(monkeypatch):
    body = dict(question='What should I try?', history=[dict(q='My house', a='Check the entry.')],
                context=dict(cad='Two rooms', practice='Interior door', unrelated='private'))
    monkeypatch.delenv('STUDIO_LLM_MODEL', raising=False)
    with pytest.raises(ValueError):
        builder_reply(body, None)
    monkeypatch.setenv('STUDIO_LLM_BASE_URL', 'http://localhost:1234/v1/')
    monkeypatch.setenv('STUDIO_LLM_MODEL', 'test')

    def model(base, payload):
        assert base == 'http://localhost:1234/v1'
        request = json.loads(payload['messages'][1]['content'])
        assert request['facts'] == dict(cad='Two rooms', practice='Interior door')
        assert request['history'] == body['history']
        return dict(answer='Check the partition.')

    assert builder_reply(body, model)['answer'] == 'Check the partition.'
    with pytest.raises(ValueError):
        builder_reply(dict(body, history=body['history']*4), model)
    with pytest.raises(ValueError):
        builder_reply(body, lambda *_: {})
