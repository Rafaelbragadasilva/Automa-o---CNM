from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether, HRFlowable
from reportlab.lib.colors import HexColor
from xml.sax.saxutils import escape
from pathlib import Path

out = Path('qa_docs/reports/Relatorio_consolidado_retestes_Cidade_na_Mao_2026-12-02.pdf')
out.parent.mkdir(parents=True, exist_ok=True)
font_path = Path(r'C:\Windows\Fonts\arial.ttf')
bold_path = Path(r'C:\Windows\Fonts\arialbd.ttf')
if font_path.exists():
    pdfmetrics.registerFont(TTFont('Arial', str(font_path)))
    if bold_path.exists(): pdfmetrics.registerFont(TTFont('Arial-Bold', str(bold_path)))
    else: pdfmetrics.registerFont(TTFont('Arial-Bold', str(font_path)))
    regular, bold = 'Arial', 'Arial-Bold'
else:
    regular, bold = 'Helvetica', 'Helvetica-Bold'

navy = HexColor('#17324D')
blue = HexColor('#236A91')
muted = HexColor('#546579')
pale = HexColor('#EEF4F8')
line = HexColor('#D6E0E8')
orange = HexColor('#9A5B00')
green = HexColor('#236B49')
red = HexColor('#A43434')

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='TitleQA', fontName=bold, fontSize=21, leading=26, textColor=navy, alignment=TA_LEFT, spaceAfter=4*mm))
styles.add(ParagraphStyle(name='SubQA', fontName=regular, fontSize=9, leading=13, textColor=muted, spaceAfter=5*mm))
styles.add(ParagraphStyle(name='H1QA', fontName=bold, fontSize=14, leading=18, textColor=navy, spaceBefore=5*mm, spaceAfter=2.5*mm, keepWithNext=True))
styles.add(ParagraphStyle(name='H2QA', fontName=bold, fontSize=10.5, leading=14, textColor=blue, spaceBefore=3.5*mm, spaceAfter=1.5*mm, keepWithNext=True))
styles.add(ParagraphStyle(name='BodyQA', fontName=regular, fontSize=9, leading=13, textColor=HexColor('#1F2D3D'), spaceAfter=1.5*mm))
styles.add(ParagraphStyle(name='SmallQA', fontName=regular, fontSize=8, leading=10.5, textColor=muted))
styles.add(ParagraphStyle(name='CellQA', fontName=regular, fontSize=8, leading=10.5, textColor=HexColor('#1F2D3D')))
styles.add(ParagraphStyle(name='CellHeadQA', fontName=bold, fontSize=8, leading=10, textColor=colors.white))
styles.add(ParagraphStyle(name='CallQA', fontName=bold, fontSize=9.5, leading=13, textColor=navy))


def P(text, style='BodyQA'):
    return Paragraph(text, styles[style])

def link(label, url):
    return f'<link href="{escape(url)}" color="#236A91"><u>{escape(label)}</u></link>'

def header_footer(canvas, doc):
    canvas.saveState()
    w,h = A4
    canvas.setStrokeColor(line); canvas.setLineWidth(0.6)
    canvas.line(18*mm, 15*mm, w-18*mm, 15*mm)
    canvas.setFont(regular, 7.5); canvas.setFillColor(muted)
    canvas.drawString(18*mm, 10*mm, 'Cidade na Mão | QA - Matrícula Escolar')
    canvas.drawRightString(w-18*mm, 10*mm, f'{doc.page}')
    canvas.restoreState()

doc = SimpleDocTemplate(str(out), pagesize=A4, rightMargin=18*mm, leftMargin=18*mm, topMargin=17*mm, bottomMargin=21*mm, title='Relatório consolidado de retestes - Cidade na Mão', author='QA - Cidade na Mão')
story = []
story.append(P('Relatório consolidado de retestes', 'TitleQA'))
story.append(P('Cidade na Mão - Matrícula Escolar | 02/12/2026 | Fonte: comentários, descrições e estados atuais dos cards no Wrike.', 'SubQA'))

summary = Table([[P('<b>Resumo:</b> foram reunidos os casos com links ou registros de teste localizados nesta sequência. Os resultados ficam limitados ao ambiente e à evidência de cada card.', 'CallQA')]], colWidths=[174*mm])
summary.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),pale),('BOX',(0,0),(-1,-1),0.8,line),('LEFTPADDING',(0,0),(-1,-1),10),('RIGHTPADDING',(0,0),(-1,-1),10),('TOPPADDING',(0,0),(-1,-1),9),('BOTTOMPADDING',(0,0),(-1,-1),9)]))
story += [summary, P('1. Casos de teste', 'H1QA')]

cases = [
('BI da matrícula - Borba', 'https://www.wrike.com/open.htm?id=4616951627', 'Ambiente Borba; painel BI liberado para teste, versão 4542098 informada pelo desenvolvimento.', 'Painel/dashboards: parcial (abas e perfis abriram, mas a aderência visual às 22 telas do protótipo não foi integralmente comparada). Indicadores: OK para os valores de 2026 do handoff. Excel: não confirmado, pois não houve arquivo acessível para inspeção. Alertas e ranking: OK. Validação com cliente: pendente.', 'Wrike atualmente Completed; o último comentário de QA ainda registra Excel não confirmado e validação com cliente pendente.'),
('BI da matrícula - Novo Airão', 'https://www.wrike.com/open.htm?id=4614715232', 'Ambiente informado pelo desenvolvimento como produção, versão 66b7d2e; leitura sem alteração de dados.', 'Painel e seis perfis: parcial; renderizaram, mas não foi comprovada aderência visual completa ao protótipo. Indicadores: parcial; baseline coincidiu, sem comparação direta com a base transacional; filtro de 2027 repetiu os totais de 2026. Excel: não confirmado. Alertas e ranking: OK. Filtros de escola/ano foram explorados e a visão de rede/2026 foi restaurada.', 'Wrike In Progress.'),
('Papéis de acesso - diretor e administrativo', 'https://www.wrike.com/open.htm?id=4616951578', 'Alvo descrito no card: Borba. O estado está como Completed, mas não há comentário ou evidência por critério.', 'O roteiro cobre papel Diretor somente leitura, papel Administrativo operacional, bloqueio de edição para Diretor, ajuste de papéis pela secretaria e reclassificação de usuários convidados. Wrike está Completed, porém não há comentário ou evidência por critério no card; não é possível confirmar os resultados individuais.', 'Wrike Completed; resultado detalhado não recuperável nos registros consultados.'),
('Sede e anexo - permissões por unidade', 'https://www.wrike.com/open.htm?id=4616951522', 'Execução solicitada em Novo Airão.', 'O roteiro cobre unidades separadas, isolamento de dados, acesso da sede ao anexo, diretor com acessos separados, identificação da turma do anexo e matrícula única na sede com turma do anexo. O comentário do card diz apenas “Validação concluída”; não informa resultado por critério.', 'Wrike Completed; evidência insuficiente para classificar cada critério.'),
('Turma multisseriada', 'https://www.wrike.com/open.htm?id=4616951473', 'Novo Airão, provedor teste; há PDF de relatório anexado ao card.', 'Foram levantadas duas falhas: séries adicionais configuradas na turma não aparecem para seleção na matrícula; e o fluxo verificado não apresentou lista/filtro por série. Para o filtro, a turma estava sem alunos, então não foi possível comprovar o resultado sobre registros. Bugs associados: 4618060644 e 4618060648.', 'Wrike Completed; o relatório está anexado ao card. As demais verificações do roteiro não estão discriminadas nos comentários consultados.'),
('Relatório de avaliação EJA', 'https://www.wrike.com/open.htm?id=4616951352', 'Novo Airão, tenant “provedor teste”, interface v1.0.0; aluno adulto sintético sem histórico, unidade/turma QA e solicitação 2026-000037.', 'Passaram os quatro checkpoints: relatório apareceu no checklist; PDF foi anexado e validado no cadastro do aluno; resultado Etapa 1 em 02/12/2026 permaneceu registrado; solicitação foi aprovada e aluno ficou Matriculado. A migração/habilitação em Borba não foi testada.', 'Wrike atualmente Completed. No início do reteste estava Backlog; não foi movimentado pelo QA durante a execução.'),
('Código INEP nas transferências', 'https://www.wrike.com/open.htm?id=4616951257', 'Borba; resultados por critério registrados no comentário do card.', 'Todos os cinco critérios foram registrados como OK: campo no cadastro, exigência na transferência, bloqueio sem código, opcionalidade na matrícula comum e distinção entre código do aluno e da escola.', 'Wrike Completed.'),
('Transferência externa com histórico em PDF', 'https://www.wrike.com/open.htm?id=4616951310', 'Borba; resultados por critério registrados no comentário do card.', 'Todos os cinco critérios foram registrados como OK: opção Fora do município, destino digitado livremente, saída do município/histórico como transferido, geração e download do PDF, e conclusão da transferência. A ausência do registro na listagem após concluir é um bug adicional separado.', 'Wrike Completed.'),
('Exportação TXT para layout do Censo - Borba', 'https://www.wrike.com/open.htm?id=4616951185', 'Requisito depende do layout específico fornecido pelo município.', 'Não testado: card bloqueado porque o modelo do Censo de Borba ainda não foi entregue. Sem o layout, não se pode confirmar campos, filtros ou parametrização.', 'Wrike Bloqueado.'),
]
for title,url,env,result,status in cases:
    block=[P(escape(title)+' - '+link('abrir card',url),'H2QA'),P('<b>Ambiente:</b> '+escape(env)),P('<b>Resultado:</b> '+escape(result)),P('<b>Estado no Wrike:</b> '+escape(status),'SmallQA')]
    story.append(KeepTogether(block))

story.append(P('2. Bugs em Bugfix 1.2', 'H1QA'))
story.append(P('Na consulta do Wrike, a pasta tem três bugs ativos e um concluído. O item concluído abaixo não tem correção comprovada; a resposta registrada trata a funcionalidade como prevista para a V2.'))
rows=[[P('Estado','CellHeadQA'),P('Bug','CellHeadQA'),P('Registro / observação','CellHeadQA')]]
bugs=[
('Reporte - ativo','Turma multisseriada não apresenta filtro por série','https://www.wrike.com/open.htm?id=4618060648','O controle/lista não foi localizado; turma vazia impediu validar filtro sobre alunos.'),
('Prioridade - ativo','Matrícula não oferece séries adicionais da turma multisseriada','https://www.wrike.com/open.htm?id=4618060644','Turma permitia 1º, 2º e 3º anos; matrícula mostrou 1º, 5º e 6º. Prioridade alta.'),
('Reporte - ativo','Registro de transferência “Fora do município” não aparece na listagem após conclusão','https://www.wrike.com/open.htm?id=4618148259','Bug informado por você e registrado no Wrike; protocolo é criado, mas a linha não aparece nem após recarga.'),
('Completed - sem correção demonstrada','Ausência da opção de exportar a lista de matrículas em TXT','https://www.wrike.com/open.htm?id=4618166704','Desenvolvimento informou recursos complementares na V2. Estado concluído não comprova que TXT foi implementado na V1.'),
]
for state,title,url,note in bugs:
    rows.append([P(escape(state),'CellQA'),P(link(title,url),'CellQA'),P(escape(note),'CellQA')])
t=Table(rows,colWidths=[35*mm,65*mm,74*mm],repeatRows=1,hAlign='LEFT')
t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),navy),('GRID',(0,0),(-1,-1),0.45,line),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,pale])]))
story.append(t)

doc.build(story, onFirstPage=header_footer, onLaterPages=header_footer)
print(out.resolve())

