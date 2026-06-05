from pathlib import Path
root = Path('.')
val_file = root / 'src' / 'validation' / 'validations.ts'
text = val_file.read_text(encoding='utf-8')
old = '.max(1440, { message: t("common_setting.notificationInterval_max") })'
new = '.max(720, { message: t("common_setting.notificationInterval_max_720") })'
count = text.count(old)
print('Found occurrences:', count)
if count < 2:
    raise SystemExit('Unexpected occurrence count: ' + str(count))
text = text.replace(old, new)
val_file.write_text(text, encoding='utf-8')
print('Updated validations.ts')
files = [root / 'src' / 'i18n' / 'locales' / lang / 'translation.json' for lang in ['en','ur','hi','de','ar']]
values = {
    'en': 'Interval cannot exceed 720 minutes',
    'ur': 'وقفہ 720 منٹ سے زیادہ نہیں ہونا چاہیے',
    'hi': 'अंतराल 720 मिनट से अधिक नहीं होना चाहिए',
    'de': 'Das Intervall darf 720 Minuten nicht überschreiten',
    'ar': 'لا يمكن أن يتجاوز الفاصل الزمني 720 دقيقة',
}
for f in files:
    data = f.read_text(encoding='utf-8')
    key = '"notificationInterval_max_720"'
    if key in data:
        print(f'{f} already contains key')
        continue
    insert = '    "notificationInterval_max_720": "' + values[f.parent.name].replace('"', '\\"') + '",\n'
    marker = '    "notificationInterval_max":'
    if marker not in data:
        raise SystemExit(f'Marker not found in {f}')
    pos = data.index(marker)
    line_end = data.index('\n', pos)
    insert_pos = line_end + 1
    data = data[:insert_pos] + insert + data[insert_pos:]
    f.write_text(data, encoding='utf-8')
    print('Updated', f)
