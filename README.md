# Vine School of Music

Two static websites that share one design system. No build step.

| Site | Path | Audience |
| --- | --- | --- |
| Vine School of Music | `index.html` | Ages 7 to adult |
| Vine Kids School of Music | `kids/index.html` | Ages 2 to 6 |

## Editing

- **Contact details:** fill in `assets/js/config.js` once. Phone, WhatsApp, email, address and hours then appear on both sites, and the enquiry forms send through WhatsApp (or email if no WhatsApp number is set).
- **Design tokens** (colours, type, spacing): `assets/css/base.css`. Site-specific styles are in `school.css` and `kids.css`.
- **Text:** edit the HTML files directly.

## Preview

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 and http://localhost:8000/kids/.
