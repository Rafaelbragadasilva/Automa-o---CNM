"""Valida CSVs QARA sem modificar arquivos. Uso: python validate_qara.py suite.csv [...]."""
import csv
import re
import sys
from pathlib import Path

HEADER = ['Title', 'Description', 'Preconditions', 'Priority', 'Automation',
          'Steps Action', 'Steps Expected result']


def validate(paths):
    errors = []
    seen_paths = set()
    for path in paths:
        suite_path = Path(path).resolve()
        if suite_path in seen_paths:
            continue
        seen_paths.add(suite_path)
        titles = set()
        try:
            with Path(path).open(encoding='utf-8-sig', newline='') as stream:
                rows = list(csv.reader(stream, strict=True))
        except (OSError, UnicodeError, csv.Error) as exc:
            errors.append(f'{path}: leitura inválida: {exc}')
            continue
        if not rows or rows[0] != HEADER:
            errors.append(f'{path}: cabeçalho diferente do template')
            continue
        if len(rows) == 1:
            errors.append(f'{path}: suite vazia')
        for index, row in enumerate(rows[1:], 2):
            label = f'{path}: registro {index}'
            if len(row) != 7:
                errors.append(f'{label}: esperado 7 campos, encontrado {len(row)}')
                continue
            if any(not field.strip() for field in row):
                errors.append(f'{label}: campo obrigatório vazio')
            title = row[0].strip()
            if re.match(r'^TC(?:[-_\s]|\d)', title, re.IGNORECASE):
                errors.append(f'{label}: remova o ID técnico do Title; use nome de negócio')
            normalized_title = ' '.join(title.split()).casefold()
            if normalized_title in titles:
                errors.append(f'{label}: Title duplicado na mesma suite: {title}')
            titles.add(normalized_title)
            if row[3] not in {'low', 'medium', 'high'}:
                errors.append(f'{label}: Priority inválida')
            if row[4] not in {'Manual', 'Automated'}:
                errors.append(f'{label}: Automation inválida')
            counts = []
            for column in (5, 6):
                lines = row[column].splitlines()
                counts.append(len(lines))
                for number, line in enumerate(lines, 1):
                    if not re.fullmatch(rf'{number}\.\s+\S.*', line):
                        errors.append(f'{label}: passo inválido em {HEADER[column]}: {number}')
            if counts[0] != counts[1] or counts[0] == 0:
                errors.append(f'{label}: ações e expectativas precisam corresponder')
    return errors


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    problems = validate(sys.argv[1:])
    print('\n'.join(problems) if problems else f'CSV válido: {len(sys.argv)-1} arquivo(s).')
    sys.exit(1 if problems else 0)
