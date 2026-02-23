import sqlite3
conn = sqlite3.connect('veterinaria.db')
c = conn.cursor()
c.execute("PRAGMA table_info(appointments)")
print("appointments columns:")
for row in c.fetchall():
    print(row)
conn.close()
