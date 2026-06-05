from pathlib import Path
replacements = {
    'src/i18n/locales/en/translation.json': '    "notificationInterval_max_720": "Interval cannot exceed 720 minutes",',
    'src/i18n/locales/ur/translation.json': '    "notificationInterval_max_720": "وقفہ 720 منٹ سے زیادہ نہیں ہونا چاہیے",',
    'src/i18n/locales/hi/translation.json': '    "notificationInterval_max_720": "अंतराल 720 मिनट से अधिक नहीं होना चाहिए",',
    'src/i18n/locales/de/translation.json': '    "notificationInterval_max_720": "Das Intervall darf 720 Minuten nicht überschreiten",',
    'src/i18n/locales/ar/translation.json': '    "notificationInterval_max_720": "لا يمكن أن يتجاوز الفاصل الزمني 720 دقيقة",',
}
for rel_path, old in replacements.items():
    path = Path(rel_path)
    text = path.read_text(encoding='utf-8-sig')
    if old not in text:
        raise SystemExit(f'Old text not found in {path}')
    new = old[:-1] if old.endswith(',') else old
    text = text.replace(old, new)
    path.write_text(text, encoding='utf-8-sig')
    print(f'Fixed {path}')
