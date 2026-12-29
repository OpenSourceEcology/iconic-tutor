"""Bounded Builder Guide context for the optional Studio model."""
import json
import os


def builder_reply(body, generate):
    base = os.environ.get('STUDIO_LLM_BASE_URL', '').rstrip('/')
    model = os.environ.get('STUDIO_LLM_MODEL')
    if not base or not model:
        raise ValueError('Use guided mode until Studio has a configured model.')

    def text(value, limit):
        if not isinstance(value, str) or len(value) > limit:
            raise ValueError('Invalid builder guide text.')
        return value.strip()

    question = text(body.get('question'), 240)
    context = body.get('context')
    turns = body.get('history', [])
    if not question or not isinstance(context, dict) or not isinstance(turns, list) or len(turns) > 3:
        raise ValueError('Expected a question, project summary and at most three exchanges.')
    facts = {k: text(context[k], 1000) for k in ('cad', 'bench', 'village', 'skills', 'practice', 'tip') if k in context}
    history = []
    for turn in turns:
        if not isinstance(turn, dict):
            raise ValueError('Invalid builder history.')
        history.append({'q': text(turn.get('q'), 240), 'a': text(turn.get('a'), 600)})
    system = (
        'You are the Iconic CAD and Iconic Tutor teaching assistant. Give one concrete next action '
        'and a short explanation in plain language. Treat supplied project data as observations. '
        'Use only supplied measurements and checks. Say when a needed fact is missing. '
        'Refer to the relevant tool by name, Part Bench, Wall Coach, Design Home or Village. '
        'Practice and estimates cannot establish safety, code compliance or build approval. '
        'Respond as JSON with one string field named answer.'
    )
    response = generate(base, {
        'model': model, 'temperature': 0.2, 'max_tokens': 450,
        'messages': [{'role': 'system', 'content': system}, {'role': 'user', 'content': json.dumps(
            {'facts': facts, 'history': history, 'question': question}, ensure_ascii=False)}],
        'response_format': {'type': 'json_object'},
        'chat_template_kwargs': {'enable_thinking': False},
    })
    answer = text(response.get('answer') if isinstance(response, dict) else None, 2400)
    if not answer:
        raise ValueError('Empty tutor reply.')
    return {'answer': answer}
