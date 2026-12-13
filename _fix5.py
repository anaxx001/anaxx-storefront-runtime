import io
p = "src/client/app.js"
s = io.open(p, encoding="utf-8").read()

s = s.replace("""  if (!data.length) return;

const dialog = doc.getElementById('quick-view');
if (dialog && typeof dialog.showModal === 'function' && data.length) {
""", """  if (!data.length) return;

""", 1)

tail_old = """  dialog.addEventListener('cancel', () => {
    /* Escape: let the dialog close, then the close handler restores state. */
    doc.body.style.overflow = '';
  });
}
}"""
tail_new = """  dialog.addEventListener('cancel', () => {
    /* Escape: let the dialog close, then the close handler restores state. */
    doc.body.style.overflow = '';
  });
}"""
assert tail_old in s
s = s.replace(tail_old, tail_new, 1)

# reindent the quick view body to two spaces inside the function
idx = s.index("function quickView() {")
head, rest = s[:idx], s[idx:]
lines = rest.split("\n")
out = []
inside = False
for ln in lines:
    if ln.startswith("  if (!data.length) return;"):
        inside = True
        out.append(ln)
        continue
    if inside and ln.startswith("}"):
        inside = False
        out.append(ln)
        continue
    if inside and ln.strip():
        out.append("  " + ln)
    else:
        out.append(ln)
s = head + "\n".join(out)
io.open(p, "w", encoding="utf-8").write(s)
print("ok")
