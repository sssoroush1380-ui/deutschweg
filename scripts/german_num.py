"""German number words from 0 to 99999."""
E1 = 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split()
T = '. . zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig'.split()
def num(n):
    if n < 20: return E1[n]
    if n < 100: return ((('ein' if n % 10 == 1 else E1[n % 10]) + 'und') if n % 10 else '') + T[n // 10]
    if n < 1000: return ('ein' if n < 200 else E1[n // 100]) + 'hundert' + (num(n % 100) if n % 100 else '')
    return ('ein' if n < 2000 else num(n // 1000)) + 'tausend' + (num(n % 1000) if n % 1000 else '')
