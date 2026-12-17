# -*- coding: utf-8 -*-
import math
import os
import datetime

try:
    from fpdf import FPDF
    HAS_FPDF = True
except ImportError:
    HAS_FPDF = False

from kivy.app import App
from kivy.uix.boxlayout import BoxLayout
from kivy.uix.gridlayout import GridLayout
from kivy.uix.label import Label
from kivy.uix.textinput import TextInput
from kivy.uix.spinner import Spinner, SpinnerOption
from kivy.uix.button import Button
from kivy.uix.switch import Switch
from kivy.uix.scrollview import ScrollView
from kivy.uix.popup import Popup
from kivy.uix.widget import Widget
from kivy.uix.screenmanager import ScreenManager, Screen, SlideTransition
from kivy.graphics import Color, Line, Rectangle, Ellipse
from kivy.clock import Clock
from kivy.metrics import dp, sp

# === ЖЕСТКАЯ ЦВЕТОВАЯ СХЕМА ===
C_BG = (0.96, 0.97, 0.98, 1)
C_CARD = (1, 1, 1, 1)
C_TEXT = (0.1, 0.1, 0.15, 1)
C_PRIMARY = (0.12, 0.53, 0.90, 1)
C_BTN_GRAY = (0.8, 0.8, 0.85, 1)
C_RED = (0.85, 0.2, 0.2, 1)

class LightSpinnerOption(SpinnerOption):
    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        self.background_normal = ''
        self.background_down = ''
        self.background_color = (1, 1, 1, 1)
        self.color = (0.1, 0.1, 0.15, 1)
        self.font_size = sp(12)
        self.height = dp(48)
        self.halign = 'left'
        self.valign = 'middle'
        self.text_size = (self.width - dp(10), None)
        self.bind(width=lambda *a: setattr(self, 'text_size', (self.width - dp(10), None)))

# ============================================================
#  Данные
# ============================================================
ALPHA_TABLE = [
    (0.015,0.200),(0.020,0.215),(0.030,0.237),(0.040,0.255),(0.050,0.270),
    (0.060,0.284),(0.070,0.297),(0.080,0.309),(0.090,0.320),(0.100,0.331),
    (0.120,0.350),(0.140,0.367),(0.160,0.383),(0.180,0.398),(0.200,0.413),
    (0.250,0.445),(0.300,0.474),(0.350,0.500),(0.400,0.525),(0.500,0.571),
    (0.600,0.613),(0.700,0.653),(0.800,0.691),(0.900,0.727),(1.000,0.762),
    (1.500,0.918),(2.000,1.052),(2.500,1.168),(3.000,1.272),(3.500,1.369),
    (4.000,1.459),(4.500,1.544),(5.000,1.625),(6.000,1.777),(7.000,1.919),
    (8.000,2.047),(9.000,2.173),(10.00,2.290),(12.00,2.510),(14.00,2.720),
    (16.00,2.910),(18.00,3.090),(20.00,3.260),
]

def calc_alpha(np_val):
    if np_val <= 0.015: return 0.2
    for i in range(len(ALPHA_TABLE)-1):
        x1,y1 = ALPHA_TABLE[i]; x2,y2 = ALPHA_TABLE[i+1]
        if np_val <= x2: return y1 + (y2-y1)*(np_val-x1)/(x2-x1)
    x1,y1 = ALPHA_TABLE[-2]; x2,y2 = ALPHA_TABLE[-1]
    return y2 + (y2-y1)*(np_val-x2)/(x2-x1)

CONSUMERS = {
    "Жилой дом с ГВС, ванны 1500-1700, душ": (250,150,100,15.6,5.6,10.0),
    "Жилой дом без ГВС, ванны 1500-1700":     (180,180,None,5.6,5.6,None),
    "Жилой дом с ГВС, душ без ванн":          (230,130,100,14.5,5.4,9.1),
    "Общежитие с общими душевыми":            (85,50,35,6.0,3.5,2.5),
    "Общежитие с душем в каждой комнате":     (140,80,60,8.0,4.3,3.7),
    "Гостиница с общими ваннами и душами":    (220,130,90,9.5,5.0,4.5),
    "Гостиница с душевыми при всех номерах":  (140,80,60,8.0,4.3,3.7),
    "Гостиница с ваннами при всех номерах":   (250,150,100,10.5,5.6,4.9),
    "Больница, санаторий (на койку)":         (350,200,150,12.5,6.8,5.7),
    "Поликлиника (на посещение)":             (13,7,6,4.6,2.5,2.1),
    "Детсад с дневным пребыванием":           (21,11.5,9.5,2.7,1.5,1.2),
    "Детсад с душем":                         (75,40,35,9.5,5.0,4.5),
    "Школа (на учащегося)":                   (10,6,4,3.0,1.7,1.3),
    "Столовая (на блюдо)":                    (12,7,5,12.5,6.5,6.0),
    "Административное здание, офис":          (12,7,5,5.6,3.0,2.6),
    "Магазин (на рабочее место)":             (8,5,3,4.0,2.2,1.8),
    "Свой вариант — ввести вручную":          (None,) * 6,
}

SYSTEMS = {"Общая (ХВС + ГВС)": 1, "Только ХВС": 2, "Только ГВС": 3}
DEFAULT_DEVICES = {1:(0.30,300.0), 2:(0.10,83.0), 3:(0.20,200.0)}
STEEL_DN = [15,20,25,32,40,50,65,80,100,125,150]

def select_diameter(q_ls, v_min=0.7, v_max=1.5):
    best = None
    for dn in STEEL_DN:
        d = dn/1000.0
        v = (q_ls/1000.0)/(math.pi*d*d/4.0)
        if v_min <= v <= v_max: return dn, v
        if v <= v_max and best is None: best = (dn, v)
    if best: return best
    d = STEEL_DN[-1]/1000.0
    return STEEL_DN[-1], (q_ls/1000.0)/(math.pi*d*d/4.0)

def hydraulic(q_ls, dn_mm, L_m, nu=1.3e-6, delta=0.0002):
    d = dn_mm/1000.0
    v = (q_ls/1000.0)/(math.pi*d*d/4.0)
    if v < 1e-6: return 0.0, 0.0, 0.0
    Re = v*d/nu
    lam = 0.11*((delta/d + 68.0/Re)**0.25)
    i = lam*v*v/(2.0*9.81*d)
    return v, i, i*L_m

# ============================================================
#  Подсказки
# ============================================================
HINTS = {
 'q_hr_u': ('Норма расхода в час', 'Сколько литров в час тратит 1 человек в самый загруженный час.'),
 'q_u': ('Суточная норма', 'Сколько литров тратит 1 человек за сутки (умывание, душ, туалет).'),
 'q0': ('Секундный расход прибора', 'Сколько литров в секунду дает 1 прибор при полном открытии (унитаз=0.1, ванна=0.2).'),
 'q0_hr': ('Часовой расход прибора', 'Сколько литров в час дает 1 прибор (унитаз=83, ванна=300).'),
 'N': ('Число приборов (N)', 'Сколько всего кранов и унитазов в здании.'),
 'U': ('Число потребителей (U)', 'Сколько людей пользуется системой (жильцы, сотрудники, койки).'),
 'L': ('Длина участка (L)', 'Длина трубы в метрах, для которой считаем потери напора.'),
 'floors': ('Этажность здания', 'Нужна для расчета требуемого напора. Влияет на высоту подъема воды и свободный напор.'),
 'h_floor': ('Высота этажа', 'Расстояние от пола до пола (обычно 2.8 - 3.0 м).'),
 'consumer': ('Тип потребителя', 'Выбор здания из Таблицы А.1.'),
 'system': ('Тип системы', 'Общая (ХВС+ГВС), только холодная или только горячая.'),
}

RESULT_HINTS = {
    'prob': ('Вероятность действия приборов (P)',
             "Показывает вероятность того, что все приборы включены одновременно.\n\n"
             "Коэффициент α (альфа) находится по таблице Б.1 СП 30.13330.2020 на основе значения N·P."),
    'flows': ('Расходы воды',
              "• Секундный (л/с) — нужен для подбора диаметра трубы.\n"
              "• Часовой (м³/ч) — нужен для подбора счетчика и насосов.\n"
              "• Суточный (м³/сут) — нужен для расчета общего потребления здания."),
    'hydro': ('Гидравлика трубы',
              "Показывает скорость воды в трубе и потери напора из-за трения.\n\n"
              "Если скорость > 1.5 м/с, вода будет шуметь. Если < 0.7 м/с — труба будет заиливаться."),
    'pressure': ('Требуемый напор (H_тр)',
                 "Это давление, которое должно быть на входе в здание, чтобы вода дошла до самого верхнего края.\n\n"
                 "1 атмосфера ≈ 10 метров водяного столба. Если город дает меньше, нужен насос.")
}

REF_HINTS = {
    'a1': ('Таблица А.1. Нормы расхода',
           "Здесь указано, сколько воды в среднем тратит один человек (или одно место/койка) в сутки и в час.\n\n"
           "Например, жилец с ванной тратит 250 литров в сутки, а офисный работник — всего 12 литров."),
    'a2': ('Таблица А.2. Расходы приборов',
           "Здесь указано, сколько воды дает один прибор при полном открытии крана.\n\n"
           "Ванна дает 0.2 л/с, а умывальник — 0.1 л/с. Программа использует эти цифры, чтобы понять, "
           "какой диаметр трубы нужен."),
    'b':  ('Таблица Б.1. Коэффициент α (альфа)',
           "Этот коэффициент учитывает, что в реальности не все краны в доме открыты одновременно.\n\n"
           "Он зависит от значения N·P. Чем больше приборов, тем выше α, и тем больше воды нужно подать.")
}

# ============================================================
#  Генератор PDF с формулами
# ============================================================
def generate_pdf_report(data):
    if not HAS_FPDF:
        return None, "Библиотека fpdf2 не установлена.\nЗайдите в Pip в Pydroid 3 и установите 'fpdf2'."

    font_paths_reg = [
        "/system/fonts/Roboto-Regular.ttf",
        "/system/fonts/DroidSans.ttf",
        "C:\\Windows\\Fonts\\arial.ttf",
        "/Library/Fonts/Arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    ]
    font_paths_bold = [
        "/system/fonts/Roboto-Bold.ttf",
        "/system/fonts/DroidSans-Bold.ttf",
        "C:\\Windows\\Fonts\\arialbd.ttf",
        "/Library/Fonts/Arial Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    ]
    
    reg_font = None
    for fp in font_paths_reg:
        if os.path.exists(fp):
            reg_font = fp
            break

    if not reg_font:
        return None, "Не найден шрифт с кириллицей. Положите файл Roboto-Regular.ttf рядом со скриптом."

    bold_font = None
    for fp in font_paths_bold:
        if os.path.exists(fp):
            bold_font = fp
            break
            
    if not bold_font:
        bold_font = reg_font

    pdf = FPDF()
    pdf.add_page()
    pdf.add_font("MainFont", "", reg_font)
    pdf.add_font("MainFont", "B", bold_font)
    
    # --- Вспомогательные функции для красивых формул ---
    def add_header(h, text):
        pdf.set_font("MainFont", size=12, style="B")
        pdf.cell(0, h, text, new_x="LMARGIN", new_y="NEXT")
        
    def add_text(h, text):
        pdf.set_font("MainFont", size=10)
        pdf.cell(0, h, text, new_x="LMARGIN", new_y="NEXT")
        
    def add_paragraph(h, text):
        pdf.set_font("MainFont", size=10)
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(0, h, text, new_x="LMARGIN", new_y="NEXT")

    def add_formula(h, formula_lines, result):
        indent = pdf.l_margin + 10
        pdf.set_font("MainFont", size=10, style="B")
        
        for i, line in enumerate(formula_lines):
            pdf.set_x(indent)
            if i == 0:
                pdf.cell(0, h, line, new_x="LMARGIN", new_y="NEXT")
            else:
                pdf.set_x(indent + 5)
                pdf.cell(0, h, line, new_x="LMARGIN", new_y="NEXT")
        
        pdf.set_x(indent)
        pdf.cell(0, h, result, new_x="LMARGIN", new_y="NEXT")
        pdf.ln(2)

    # --- ЗАГОЛОВОК ---
    pdf.set_font("MainFont", size=14, style="B")
    pdf.cell(0, 10, "РАСЧЕТ ВНУТРЕННЕГО ВОДОСНАБЖЕНИЯ", new_x="LMARGIN", new_y="NEXT", align='C')
    add_text(8, "Выполнен по СП 30.13330.2020 «Внутренний водопровод и канализация зданий»")
    pdf.ln(8)
    
    # --- 1. ИСХОДНЫЕ ДАННЫЕ ---
    add_header(8, "1. Исходные данные")
    add_text(6, f"Тип потребителя: {data['consumer_name']}")
    add_text(6, f"Рассчитываемая система: {data['system_name']}")
    add_text(6, f"Количество водоразборных приборов (N): {data['N']:g} шт.")
    add_text(6, f"Количество потребителей (U): {data['U']:g} чел.")
    add_text(6, f"Количество этажей: {data['n_et']}")
    add_text(6, f"Высота этажа: {data['h_floor']:g} м")
    add_text(6, f"Длина расчетного участка (L): {data['L']:g} м")
    add_text(6, f"Материал труб: {'Сталь (старые)' if data['old_pipe'] else 'Сталь (новые)'}")
    pdf.ln(5)

    # --- 2. РАСХОДЫ ВОДЫ ---
    add_header(8, "2. Определение расчетных расходов воды")
    
    add_paragraph(6, "2.1. Вероятность действия санитарно-технических приборов (п. 5.2, формула 5.2):")
    add_formula(6, 
        ["P = (q_hr,u · U) / (3600 · q₀ · N)"],
        f"P = ({data['q_hr_u']} · {data['U']:g}) / (3600 · {data['q0']} · {data['N']:g}) = {data['P']:.5f}"
    )
    
    add_paragraph(6, "2.2. Вероятность действия приборов для часового расхода:")
    add_formula(6, 
        ["P_hr = (q_hr,u · U) / (q₀,hr · N)"],
        f"P_hr = ({data['q_hr_u']} · {data['U']:g}) / ({data['q0_hr']} · {data['N']:g}) = {data['P_hr']:.5f}"
    )

    add_paragraph(6, "2.3. Определение коэффициента α (табл. Б.1):")
    add_text(6, f"Для секундного расхода: N · P = {data['N']:g} · {data['P']:.5f} = {data['N']*data['P']:.4f}, принимаем α = {data['a']:.4f}")
    add_text(6, f"Для часового расхода: N · P_hr = {data['N']:g} · {data['P_hr']:.5f} = {data['N']*data['P_hr']:.4f}, принимаем α_hr = {data['a_hr']:.4f}")
    pdf.ln(3)

    add_paragraph(6, "2.4. Максимальный секундный расход воды (п. 5.3, формула 5.3):")
    add_formula(6, 
        ["q = 5 · q₀ · α"],
        f"q = 5 · {data['q0']} · {data['a']:.4f} = {data['q_sec']:.3f} л/с"
    )

    add_paragraph(6, "2.5. Максимальный часовой расход воды (п. 5.3, формула 5.4):")
    add_formula(6, 
        ["q_hr = 0.005 · q₀,hr · α_hr"],
        f"q_hr = 0.005 · {data['q0_hr']} · {data['a_hr']:.4f} = {data['q_hr']:.3f} м³/ч"
    )

    add_paragraph(6, "2.6. Суточный расход воды:")
    add_formula(6, 
        ["q_сут = (q_u · U) / 1000"],
        f"q_сут = ({data['q_u']} · {data['U']:g}) / 1000 = {data['q_sut']:.3f} м³/сут"
    )
    pdf.ln(5)

    # --- 3. ГИДРАВЛИКА ---
    add_header(8, "3. Гидравлический расчет")
    
    add_paragraph(6, "3.1. Подбор диаметра из условия рекомендуемой скорости (0.7 - 1.5 м/с):")
    add_text(6, f"Принят условный проход DN = {data['dn']} мм.")
    pdf.ln(3)

    add_paragraph(6, "3.2. Фактическая скорость воды:")
    add_formula(6, 
        ["v = 4 · q / (π · d²)"],
        f"v = 4 · {data['q_sec']/1000:.5f} / (3.14159 · ({data['dn']/1000:.3f})²) = {data['v']:.3f} м/с"
    )

    add_paragraph(6, "3.3. Потери напора по длине (по формуле Альтшуля):")
    Re = data['v'] * (data['dn']/1000) / 1.3e-6
    add_formula(6, 
        ["Re = v · d / ν"],
        f"Re = {data['v']:.3f} · {data['dn']/1000:.3f} / 1.3e-6 = {Re:.0f}"
    )
    
    delta = 0.001 if data['old_pipe'] else 0.0002
    lam = data['i'] * 2 * 9.81 * (data['dn']/1000) / (data['v']**2)
    add_formula(6, 
        ["λ = 0.11 · (Δ/d + 68/Re)^0.25"],
        f"λ = 0.11 · ({delta}/{data['dn']/1000:.3f} + 68/{Re:.0f})^0.25 = {lam:.4f}"
    )
    
    add_formula(6, 
        ["i = λ · v² / (2 · g · d)"],
        f"i = {lam:.4f} · {data['v']:.3f}² / (2 · 9.81 · {data['dn']/1000:.3f}) = {data['i']:.5f} м/м"
    )
    
    add_formula(6, 
        ["h = i · L"],
        f"h = {data['i']:.5f} · {data['L']:g} = {data['h']:.3f} м"
    )

    add_paragraph(6, "3.4. Местные потери (принимаются как 30% от линейных):")
    add_formula(6, 
        ["h_м = 0.3 · h"],
        f"h_м = 0.3 · {data['h']:.3f} = {data['h_mest']:.3f} м"
    )
    pdf.ln(5)

    # --- 4. ТРЕБУЕМЫЙ НАПОР ---
    add_header(8, "4. Определение требуемого напора (п. 8.23)")
    
    add_paragraph(6, "4.1. Геометрическая высота подъема воды:")
    add_formula(6, 
        ["H_geom = (n_эт - 1) · h_эт"],
        f"H_geom = ({data['n_et']} - 1) · {data['h_floor']:g} = {data['H_geom']:.2f} м"
    )

    add_paragraph(6, "4.2. Свободный напор у диктующего прибора (для жилых зданий):")
    add_formula(6, 
        ["H_своб = 10 + 4 · (n_эт - 1)"],
        f"H_своб = 10 + 4 · ({data['n_et']} - 1) = {data['H_svob']:.2f} м"
    )

    add_paragraph(6, "4.3. Итоговый требуемый напор на вводе:")
    add_formula(6, 
        ["H_тр = H_geom + h + h_м + H_своб"],
        f"H_тр = {data['H_geom']:.2f} + {data['h']:.2f} + {data['h_mest']:.2f} + {data['H_svob']:.2f} = {data['H_req']:.2f} м"
    )
    
    add_text(6, f"В пересчете на атмосферы: {data['H_req']/10.2:.2f} атм.")
    pdf.ln(10)

    # --- ПОДПИСЬ ---
    add_text(8, "Дата формирования: " + datetime.datetime.now().strftime("%d.%m.%Y %H:%M"))
    add_text(8, "Расчет выполнен автоматически в программе WaterCalc.")
    
    if data['H_req'] > 30:
        pdf.ln(4)
        pdf.set_text_color(200, 0, 0)
        add_paragraph(6, "ВНИМАНИЕ: Требуемый напор превышает 30 м (3 атм). Требуется установка повысительных насосов.")
        pdf.set_text_color(0, 0, 0)

    filename = f"WaterCalc_{datetime.datetime.now().strftime('%Y%m%d_%H%M')}.pdf"
    save_path = os.path.join("/storage/emulated/0/Download", filename)
    
    if not os.path.exists("/storage/emulated/0/Download"):
        save_path = filename

    try:
        pdf.output(save_path)
        return save_path, None
    except Exception as e:
        return None, f"Ошибка при сохранении файла: {e}"


# ============================================================
#  Схемы
# ============================================================
class BuildingSchematic(Widget):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.bind(pos=self._redraw, size=self._redraw)
    def _redraw(self, *a):
        self.canvas.clear()
        x, y = self.pos; w, h = self.size
        if w < 50 or h < 50: return
        with self.canvas:
            Color(0.9, 0.95, 1, 1); Rectangle(pos=(x, y), size=(w, h))
            Color(0.7, 0.6, 0.5, 1); Rectangle(pos=(x, y), size=(w, h * 0.1))
            bx, by, bw, bh = x + w * 0.3, y + h * 0.1, w * 0.4, h * 0.7
            Color(1, 1, 1, 1); Rectangle(pos=(bx, by), size=(bw, bh))
            Color(0.3, 0.3, 0.3, 1); Line(rectangle=(bx, by, bw, bh), width=1.5)
            Line(points=[bx - 10, by + bh, bx + bw/2, by + bh + 20, bx + bw + 10, by + bh, bx - 10, by + bh], width=1.5)
            for i in range(1, 5): Line(points=[bx, by + bh * i / 5, bx + bw, by + bh * i / 5], width=1)
            for i in range(5):
                fy = by + bh * (i + 0.6) / 5
                for j in range(2):
                    Color(0.5, 0.75, 1, 1); Rectangle(pos=(bx + bw * (0.2 + j * 0.4), fy - 5), size=(bw * 0.2, 10))
            Color(0.1, 0.5, 0.9, 1); Line(points=[x, y + h*0.15, bx, y + h*0.15], width=3)
            px = bx + bw * 0.5; Line(points=[px, y + h*0.15, px, by + bh - 5], width=3)
            Color(0.9, 0.3, 0.1, 1)
            for i in range(5): Ellipse(pos=(px - 4, by + bh * (i + 0.5) / 5 - 4), size=(8, 8))

class PipeFlowSchematic(Widget):
    velocity = 1.0
    def __init__(self, **kw):
        super().__init__(**kw); self.bind(pos=self._redraw, size=self._redraw)
    def _redraw(self, *a):
        self.canvas.clear()
        x, y = self.pos; w, h = self.size
        if w < 50 or h < 50: return
        with self.canvas:
            Color(0.9, 0.95, 1, 1); Rectangle(pos=(x, y), size=(w, h))
            cx, cy = x + w*0.5, y + h*0.5; pw, ph = w * 0.8, h * 0.4; px, py = cx - pw/2, cy - ph/2
            Color(0.6, 0.6, 0.65, 1); Rectangle(pos=(px, py), size=(pw, ph))
            Color(0.3, 0.65, 0.95, 1); Rectangle(pos=(px+3, py+3), size=(pw-6, ph-6))
            Color(1, 1, 1, 0.9); n = max(2, int(2 + self.velocity * 2))
            for i in range(n):
                ax = px + pw * (i + 0.5) / n; ay = cy
                Line(points=[ax - 8, ay, ax + 2, ay], width=1.5); Line(points=[ax - 4, ay + 4, ax + 2, ay, ax - 4, ay - 4], width=1.5)

# ============================================================
#  Базовые компоненты
# ============================================================
class BaseScreen(Screen):
    def __init__(self, **kw):
        super().__init__(**kw)
        with self.canvas.before:
            Color(*C_BG); self.bg = Rectangle(pos=self.pos, size=self.size)
        self.bind(pos=self._update_bg, size=self._update_bg)
    def _update_bg(self, *a):
        self.bg.pos = self.pos; self.bg.size = self.size

def show_hint_popup(title, text, schematic_cls=None):
    box = BoxLayout(orientation='vertical', spacing=dp(10), padding=dp(15))
    with box.canvas.before:
        Color(1, 1, 1, 1); bg = Rectangle(pos=box.pos, size=box.size)
    box.bind(pos=lambda *a: setattr(bg, 'pos', box.pos), size=lambda *a: setattr(bg, 'size', box.size))
    box.add_widget(Label(text=f"[b]{title}[/b]", markup=True, color=C_TEXT, size_hint_y=None, height=dp(30), font_size=sp(16)))
    if schematic_cls is not None: box.add_widget(schematic_cls(size_hint_y=None, height=dp(120)))
    body = Label(text=text, halign='left', valign='top', color=C_TEXT, size_hint_y=None, font_size=sp(14))
    body.bind(width=lambda *a: setattr(body, 'text_size', (body.width, None)), texture_size=lambda *a: setattr(body, 'height', body.texture_size[1]))
    sv = ScrollView(); sv.add_widget(body); box.add_widget(sv)
    close = Button(text="Понятно", size_hint_y=None, height=dp(46), background_color=C_PRIMARY, background_normal='', bold=True, color=(1,1,1,1))
    box.add_widget(close)
    pop = Popup(content=box, size_hint=(0.9, 0.8), title="", separator_color=C_PRIMARY, background_color=(1,1,1,1))
    close.bind(on_press=pop.dismiss); pop.open()

class FieldRow(BoxLayout):
    def __init__(self, key, label_text, default, **kw):
        super().__init__(orientation='horizontal', size_hint_y=None, height=dp(56), spacing=dp(8), **kw)
        self.key = key
        lbl = Label(text=label_text, size_hint_x=0.45, halign='left', valign='middle', color=C_TEXT, text_size=(dp(150), None), font_size=sp(13))
        lbl.bind(width=lambda *a: setattr(lbl, 'text_size', (lbl.width, None)))
        self.add_widget(lbl)
        
        self.input = TextInput(
            text=default, multiline=False, input_filter='float', 
            size_hint_x=0.35, font_size=sp(16), 
            foreground_color=(0, 0, 0, 1), 
            background_color=C_CARD,
            background_normal='', background_active='',
            cursor_color=C_PRIMARY, 
            padding=[dp(8), dp(14), dp(8), dp(14)]
        )
        with self.input.canvas.after:
            Color(0.8, 0.8, 0.8, 1)
            self.input.rect = Line(rectangle=(self.input.x, self.input.y, self.input.width, self.input.height), width=1)
        self.input.bind(pos=lambda *a: setattr(self.input.rect, 'rectangle', (self.input.x, self.input.y, self.input.width, self.input.height)),
                        size=lambda *a: setattr(self.input.rect, 'rectangle', (self.input.x, self.input.y, self.input.width, self.input.height)))
        
        self.add_widget(self.input)
        
        btn = Button(text="?", size_hint_x=None, width=dp(40), background_color=C_PRIMARY, background_normal='', bold=True, color=(1,1,1,1))
        btn.bind(on_press=self._hint)
        self.add_widget(btn)

    def _hint(self, *_):
        title, text = HINTS[self.key]
        if self.key in ('q0', 'q0_hr', 'L'): sch = PipeFlowSchematic
        elif self.key in ('N', 'U', 'floors', 'h_floor'): sch = BuildingSchematic
        else: sch = None
        show_hint_popup(title, text, sch)

# ============================================================
#  Экраны
# ============================================================
class MainScreen(BaseScreen):
    def __init__(self, **kw):
        super().__init__(**kw)
        root = BoxLayout(orientation='vertical', padding=dp(10), spacing=dp(10))
        root.add_widget(Label(text="Водоснабжение\nСП 30.13330.2020", halign='center', color=C_TEXT, size_hint_y=None, height=dp(50), font_size=sp(18), bold=True))
        root.add_widget(BuildingSchematic(size_hint_y=None, height=dp(120)))
        
        sv = ScrollView()
        form = GridLayout(cols=1, size_hint_y=None, spacing=dp(8))
        form.bind(minimum_height=form.setter('height'))
        
        self.consumer_sp = self._add_spinner(form, 'consumer', 'Тип здания')
        self.system_sp = self._add_spinner(form, 'system', 'Система')
        
        self.fields = {}
        for key, lbl, default in [
                ('q_hr_u', 'q_hr,u, л/ч·чел', '15.6'), ('q_u', 'q_u, л/сут·чел', '250'),
                ('q0', 'q0, л/с', '0.3'), ('q0_hr', 'q0,hr, л/ч', '300'),
                ('N', 'N приборов', '100'), ('U', 'U потребителей', '100'),
                ('L', 'L, м', '10'), ('floors', 'Этажей', '5'), ('h_floor','Выс. этажа, м', '2.8')]:
            fr = FieldRow(key, lbl, default)
            self.fields[key] = fr
            form.add_widget(fr)
            
        sw_box = BoxLayout(size_hint_y=None, height=dp(40), spacing=dp(10))
        sw_label = Label(text="Старые стальные трубы", color=C_TEXT, size_hint_x=0.8, halign='left', font_size=sp(12))
        sw_label.bind(size=lambda *a: setattr(sw_label, 'text_size', (sw_label.width, None)))
        sw_box.add_widget(sw_label)
        self.pipe_switch = Switch(active=False, size_hint_x=0.2)
        sw_box.add_widget(self.pipe_switch)
        form.add_widget(sw_box)
        
        sv.add_widget(form); root.add_widget(sv)
        
        self.calc_btn = Button(text="РАССЧИТАТЬ", size_hint_y=None, height=dp(54), background_color=C_PRIMARY, background_normal='', bold=True, font_size=sp(16), color=(1,1,1,1))
        self.calc_btn.bind(on_press=self._calc)
        root.add_widget(self.calc_btn)
        self.add_widget(root)

    def _add_spinner(self, form, key, label):
        row = BoxLayout(orientation='horizontal', size_hint_y=None, height=dp(56), spacing=dp(8))
        row.add_widget(Label(text=label, size_hint_x=0.45, color=C_TEXT, halign='left', font_size=sp(13)))
        
        if key == 'consumer':
            spinner = Spinner(text=list(CONSUMERS.keys())[0], values=list(CONSUMERS.keys()), size_hint_x=0.35, font_size=sp(11), background_normal='', background_down='', background_color=(0.9,0.9,0.9,1), color=C_TEXT, shorten=True, shorten_from='right', option_cls=LightSpinnerOption)
            spinner.bind(text=lambda *a: self._sync_consumer())
        else:
            spinner = Spinner(text=list(SYSTEMS.keys())[0], values=list(SYSTEMS.keys()), size_hint_x=0.35, font_size=sp(12), background_normal='', background_down='', background_color=(0.9,0.9,0.9,1), color=C_TEXT, option_cls=LightSpinnerOption)
            spinner.bind(text=lambda *a: self._sync_system())
        
        row.add_widget(spinner)
        hb = Button(text="?", size_hint_x=None, width=dp(40), background_color=C_PRIMARY, background_normal='', bold=True, color=(1,1,1,1))
        hb.bind(on_press=lambda _: show_hint_popup(HINTS[key][0], HINTS[key][1], BuildingSchematic))
        row.add_widget(hb)
        form.add_widget(row)
        return spinner

    def _sync_consumer(self):
        data = CONSUMERS.get(self.consumer_sp.text)
        if not data or data[0] is None: return
        s = SYSTEMS[self.system_sp.text]
        idx = 0 if s==1 else 1 if s==2 else 2
        q_u, q_hr = data[idx], data[idx+3]
        self.fields['q_hr_u'].input.text = "" if q_hr is None else str(q_hr)
        self.fields['q_u'].input.text = "" if q_u is None else str(q_u)

    def _sync_system(self):
        d0, d0h = DEFAULT_DEVICES[SYSTEMS[self.system_sp.text]]
        self.fields['q0'].input.text = str(d0)
        self.fields['q0_hr'].input.text = str(d0h)
        self._sync_consumer()

    def _calc(self, *_):
        try:
            d = {k: float(f.input.text.replace(",", ".")) for k, f in self.fields.items()}
        except ValueError:
            self.calc_btn.text = "ОШИБКА ВВОДА"
            self.calc_btn.background_color = C_RED
            Clock.schedule_once(lambda *_: setattr(self.calc_btn, 'text', 'РАССЧИТАТЬ') or setattr(self.calc_btn, 'background_color', C_PRIMARY), 1.5)
            return
        if min(d.values()) <= 0: return

        P = d['q_hr_u'] * d['U'] / (3600.0 * d['q0'] * d['N'])
        P_hr = d['q_hr_u'] * d['U'] / (d['q0_hr'] * d['N'])
        a_sec, a_hr = calc_alpha(d['N'] * P), calc_alpha(d['N'] * P_hr)
        q_sec, q_hr, q_sut = 5.0 * d['q0'] * a_sec, 0.005 * d['q0_hr'] * a_hr, d['q_u'] * d['U'] / 1000.0
        
        dn, _ = select_diameter(q_sec)
        delta = 0.001 if self.pipe_switch.active else 0.0002
        v, i, h = hydraulic(q_sec, dn, d['L'], delta=delta)

        n_et, h_et = int(d['floors']), d['h_floor']
        H_geom = (n_et - 1) * h_et 
        H_svob = 10.0 + 4.0 * (n_et - 1) 
        h_mest = 0.3 * h 
        H_req = H_geom + h + h_mest + H_svob

        r = dict(P=P, P_hr=P_hr, a=a_sec, a_hr=a_hr, q_sec=q_sec, q_hr=q_hr, q_sut=q_sut, 
                 dn=dn, v=v, i=i, h=h, L=d['L'], N=d['N'], U=d['U'], old_pipe=self.pipe_switch.active,
                 n_et=n_et, H_geom=H_geom, H_svob=H_svob, h_mest=h_mest, H_req=H_req,
                 consumer_name=self.consumer_sp.text, system_name=self.system_sp.text,
                 h_floor=d['h_floor'],
                 q_hr_u=d['q_hr_u'], q_u=d['q_u'], q0=d['q0'], q0_hr=d['q0_hr'])
        
        self.manager.get_screen('results').show(r)
        self.manager.current = 'results'


class ResultsScreen(BaseScreen):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.last_data = None
        
        self.root = BoxLayout(orientation='vertical', padding=dp(10), spacing=dp(10))
        self.root.add_widget(Label(text="Результаты", color=C_TEXT, size_hint_y=None, height=dp(40), font_size=sp(18), bold=True))
        
        self.pipe_sch = PipeFlowSchematic(size_hint_y=None, height=dp(100))
        self.root.add_widget(self.pipe_sch)
        
        self.sv = ScrollView()
        self.content = BoxLayout(orientation='vertical', size_hint_y=None, spacing=dp(12), padding=(0, dp(5)))
        self.content.bind(minimum_height=self.content.setter('height'))
        self.sv.add_widget(self.content)
        self.root.add_widget(self.sv)
        
        btns = BoxLayout(size_hint_y=None, height=dp(50), spacing=dp(10))
        back = Button(text="Назад", background_color=C_BTN_GRAY, background_normal='', bold=True, color=C_TEXT)
        back.bind(on_press=lambda *_: setattr(self.manager, 'current', 'main'))
        btns.add_widget(back)
        
        pdf_btn = Button(text="В PDF", background_color=(0.2, 0.65, 0.3, 1), background_normal='', bold=True, color=(1,1,1,1))
        pdf_btn.bind(on_press=self._export_pdf)
        btns.add_widget(pdf_btn)
        
        self.root.add_widget(btns)
        self.add_widget(self.root)

    def _export_pdf(self, *_):
        if not self.last_data: return
        path, error = generate_pdf_report(self.last_data)
        
        box = BoxLayout(orientation='vertical', spacing=dp(10), padding=dp(15))
        with box.canvas.before:
            Color(1, 1, 1, 1)
            bg = Rectangle(pos=box.pos, size=box.size)
        box.bind(pos=lambda *a: setattr(bg, 'pos', box.pos), size=lambda *a: setattr(bg, 'size', box.size))
        
        if error:
            msg = Label(text=error, color=C_RED, halign='center', valign='middle')
        else:
            msg = Label(text=f"[b]Документ сохранен![/b]\n\nПуть:\n{path}", markup=True, halign='center', valign='middle', color=C_TEXT)
            
        msg.bind(width=lambda *a: setattr(msg, 'text_size', (msg.width - dp(20), None)))
        box.add_widget(msg)
        
        close = Button(text="ОК", size_hint_y=None, height=dp(46), background_color=C_PRIMARY, background_normal='', color=(1,1,1,1), bold=True)
        box.add_widget(close)
        
        pop = Popup(content=box, title="Экспорт", size_hint=(0.9, 0.5), 
                    title_color=C_TEXT, separator_color=C_PRIMARY, 
                    background_color=(1,1,1,1))
        close.bind(on_press=pop.dismiss)
        pop.open()

    def _add_section(self, title, text, hint_key):
        box = BoxLayout(orientation='vertical', size_hint_y=None, spacing=dp(4))
        box.bind(minimum_height=box.setter('height'))
        header = BoxLayout(size_hint_y=None, height=dp(30), spacing=dp(6))
        header_lbl = Label(text=f"[b]{title}[/b]", markup=True, color=C_TEXT, halign='left', valign='middle', size_hint_x=1, font_size=sp(14))
        header_lbl.bind(width=lambda *a: setattr(header_lbl, 'text_size', (header_lbl.width, None)))
        header.add_widget(header_lbl)
        btn = Button(text="?", size_hint_x=None, width=dp(30), background_color=C_PRIMARY, background_normal='', bold=True, color=(1,1,1,1))
        btn.bind(on_press=lambda _: show_hint_popup(*RESULT_HINTS[hint_key]))
        header.add_widget(btn)
        box.add_widget(header)
        lbl = Label(text=text, halign='left', valign='top', color=C_TEXT, size_hint_y=None, font_size=sp(14), markup=True)
        lbl.bind(width=lambda *a: setattr(lbl, 'text_size', (lbl.width, None)), texture_size=lambda *a: setattr(lbl, 'height', lbl.texture_size[1]))
        box.add_widget(lbl)
        self.content.add_widget(box)

    def show(self, r):
        self.last_data = r
        self.pipe_sch.velocity = max(0.1, r['v'])
        self.pipe_sch._redraw()
        self.content.clear_widgets()
        
        self._add_section("Исходные данные", f"Приборов N = {r['N']:g}\nПотребителей U = {r['U']:g}\nДлина L = {r['L']:g} м\nЭтажей: {r['n_et']}", 'prob')
        self._add_section("Вероятности и α", f"P = {r['P']:.5f}\nP_hr = {r['P_hr']:.5f}\nN·P = {r['N']*r['P']:.4f}  ->  α = {r['a']:.4f}\nN·P_hr = {r['N']*r['P_hr']:.4f}  ->  α_hr = {r['a_hr']:.4f}", 'prob')
        self._add_section("Расходы воды", f"Секундный: [color=#1976D2][b]{r['q_sec']:.3f}[/b][/color] л/с\nЧасовой:   [color=#1976D2][b]{r['q_hr']:.3f}[/b][/color] м³/ч\nСуточный:  [color=#1976D2][b]{r['q_sut']:.3f}[/b][/color] м³/сут", 'flows')
        mark = " (старые)" if r.get('old_pipe') else " (новые)"
        self._add_section(f"Гидравлика{mark}", f"Диаметр: [b]{r['dn']} мм[/b]\nСкорость: [b]{r['v']:.3f} м/с[/b]\nПотери на трение: {r['h']:.3f} м\nМестные потери (30%): {r['h_mest']:.3f} м", 'hydro')
        
        color = "#43A047" if r['H_req'] < 20 else "#FB8C00" if r['H_req'] <= 30 else "#E53935"
        self._add_section("Требуемый напор (п. 8.23)", f"Геом. высота: {r['H_geom']:.2f} м\nСвободный напор: {r['H_svob']:.2f} м\nИтого H_тр: [color={color}][b]{r['H_req']:.2f} м[/b][/color]\n(или {r['H_req']/10.2:.2f} атм)", 'pressure')


class ReferenceScreen(BaseScreen):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.root = BoxLayout(orientation='vertical', padding=dp(10), spacing=dp(10))
        self.root.add_widget(Label(text="Справочник", color=C_TEXT, size_hint_y=None, height=dp(40), font_size=sp(18), bold=True))
        tab_bar = BoxLayout(size_hint_y=None, height=dp(45), spacing=dp(2))
        
        self.btn1 = Button(text="А.1", background_normal='', color=C_TEXT)
        self.btn2 = Button(text="А.2", background_normal='', color=C_TEXT)
        self.btn3 = Button(text="Б. α", background_normal='', color=C_TEXT)
        
        self.btn1.bind(on_press=lambda *_: self.switch_tab(1))
        self.btn2.bind(on_press=lambda *_: self.switch_tab(2))
        self.btn3.bind(on_press=lambda *_: self.switch_tab(3))
        
        tab_bar.add_widget(self.btn1); tab_bar.add_widget(self.btn2); tab_bar.add_widget(self.btn3)
        self.root.add_widget(tab_bar)
        
        self.content_area = BoxLayout()
        self.page1 = self._make_page_a1()
        self.page2 = self._make_page_a2()
        self.page3 = self._make_page_b()
        self.content_area.add_widget(self.page1); self.content_area.add_widget(self.page2); self.content_area.add_widget(self.page3)
        self.root.add_widget(self.content_area)
        
        back = Button(text="Назад", size_hint_y=None, height=dp(50), background_color=C_BTN_GRAY, background_normal='', bold=True, color=C_TEXT)
        back.bind(on_press=lambda *_: setattr(self.manager, 'current', 'main'))
        self.root.add_widget(back)
        self.add_widget(self.root)
        self.switch_tab(1)

    def switch_tab(self, idx):
        self.btn1.background_color = C_PRIMARY if idx == 1 else C_BTN_GRAY
        self.btn1.color = (1,1,1,1) if idx == 1 else C_TEXT
        self.btn2.background_color = C_PRIMARY if idx == 2 else C_BTN_GRAY
        self.btn2.color = (1,1,1,1) if idx == 2 else C_TEXT
        self.btn3.background_color = C_PRIMARY if idx == 3 else C_BTN_GRAY
        self.btn3.color = (1,1,1,1) if idx == 3 else C_TEXT
        self.page1.opacity = 1 if idx == 1 else 0
        self.page2.opacity = 1 if idx == 2 else 0
        self.page3.opacity = 1 if idx == 3 else 0

    def _make_base_page(self, hint_key):
        page = BoxLayout(orientation='vertical', size_hint_y=1)
        top_bar = BoxLayout(size_hint_y=None, height=dp(36), spacing=dp(5))
        top_bar.add_widget(Widget())
        hb = Button(text="Пояснение", size_hint_x=None, width=dp(100), background_color=C_PRIMARY, background_normal='', font_size=sp(12), color=(1,1,1,1))
        hb.bind(on_press=lambda _: show_hint_popup(*REF_HINTS[hint_key]))
        top_bar.add_widget(hb); page.add_widget(top_bar)
        sv = ScrollView()
        with sv.canvas.before:
            Color(1,1,1,1); bg = Rectangle(pos=sv.pos, size=sv.size)
        sv.bind(pos=lambda *a: setattr(bg, 'pos', sv.pos), size=lambda *a: setattr(bg, 'size', sv.size))
        page.add_widget(sv)
        return page, sv

    def _make_page_a1(self):
        page, sv = self._make_base_page('a1')
        lbl = Label(text="[b]Таблица А.1 (Нормы)[/b]\n\nЖилой дом с ГВС:\n250 л/сут, 15.6 л/ч\n\nБольница:\n350 л/сут, 12.5 л/ч", color=C_TEXT, halign='left', valign='top', size_hint_y=None, padding=(dp(10),dp(10)), markup=True)
        lbl.bind(width=lambda *a: setattr(lbl, 'text_size', (lbl.width, None)), texture_size=lambda *a: setattr(lbl, 'height', lbl.texture_size[1]))
        sv.add_widget(lbl); return page

    def _make_page_a2(self):
        page, sv = self._make_base_page('a2')
        lbl = Label(text="[b]Таблица А.2 (Приборы)[/b]\n\nУнитаз:\nq0=0.1 л/с, q0hr=83 л/ч\n\nВанна:\nq0=0.2 л/с, q0hr=300 л/ч", color=C_TEXT, halign='left', valign='top', size_hint_y=None, padding=(dp(10),dp(10)), markup=True)
        lbl.bind(width=lambda *a: setattr(lbl, 'text_size', (lbl.width, None)), texture_size=lambda *a: setattr(lbl, 'height', lbl.texture_size[1]))
        sv.add_widget(lbl); return page

    def _make_page_b(self):
        page, sv = self._make_base_page('b')
        grid_container = BoxLayout(size_hint_y=None, padding=(dp(10), dp(10)))
        grid_container.bind(minimum_height=grid_container.setter('height'))
        grid = GridLayout(cols=2, size_hint_y=None, size_hint_x=1, spacing=dp(2))
        grid.bind(minimum_height=grid.setter('height'))
        grid.add_widget(Label(text="N·P", color=C_TEXT, bold=True, size_hint_y=None, height=dp(30)))
        grid.add_widget(Label(text="α", color=C_TEXT, bold=True, size_hint_y=None, height=dp(30)))
        for npv, a in ALPHA_TABLE:
            grid.add_widget(Label(text=f"{npv:.3f}", color=C_TEXT, size_hint_y=None, height=dp(25)))
            grid.add_widget(Label(text=f"{a:.3f}", color=C_TEXT, size_hint_y=None, height=dp(25)))
        grid_container.add_widget(grid); sv.add_widget(grid_container); return page

# ============================================================
#  Приложение
# ============================================================
class WaterCalcApp(App):
    def build(self):
        sm = ScreenManager(transition=SlideTransition(duration=0.2))
        sm.add_widget(MainScreen(name='main'))
        sm.add_widget(ResultsScreen(name='results'))
        sm.add_widget(ReferenceScreen(name='reference'))
        return sm

if __name__ == '__main__':
    WaterCalcApp().run()