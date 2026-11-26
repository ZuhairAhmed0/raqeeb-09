def strip_separators(value):
    return value.replace(" ", "").replace("-", "")


def normalize_phone(value):
    phone = strip_separators(value)
    if phone.startswith("+249"):
        phone = "0" + phone[4:]
    elif phone.startswith("249"):
        phone = "0" + phone[3:]
    return phone


def phone_forms(phone):
    forms = {phone}
    if phone.startswith("0"):
        forms.add("249" + phone[1:])
    return forms
