import qrcode
from PIL import Image

DATA = "https://2x2tv.ru/"
LOGO_PATH = "logo_2x2.png"
OUTPUT_FILE = "qr_with_logo.png"

try:
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H)
    qr.add_data(DATA)
    qr.make()
    img = qr.make_image().convert('RGB')

    # Открываем логотип и делаем его размером 1/5 от QR-кода
    logo = Image.open(LOGO_PATH)
    logo_size = img.size[0] // 5
    logo = logo.resize((logo_size, logo_size))

    # Вставляем по центру
    pos = ((img.size[0] - logo.size[0]) // 2, (img.size[1] - logo.size[1]) // 2)
    img.paste(logo, pos)

    img.save(OUTPUT_FILE)
    print(f"УСПЕХ! Файл {OUTPUT_FILE} сохранен.")
except Exception as e:
    print(f"ОШИБКА: {e}")