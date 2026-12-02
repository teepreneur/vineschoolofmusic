# Vine School of Music

Two static websites that share one design system. No build step.

| Site | Path | Audience |
| --- | --- | --- |
| Vine School of Music | `index.html` | Ages 7 to adult |
| Vine Kids School of Music | `kids/index.html` | Ages 2 to 6 |

## Editing

The pages at `index.html` and `kids/index.html` are built files with their styles and scripts inlined, so each one works when opened on its own. Edit the sources in `src/`, then rebuild:

```bash
python3 build.py
```

- **Contact details:** fill in `src/assets/js/config.js` once. Phone, WhatsApp, email, address and hours then appear on both sites, and the enquiry forms send through WhatsApp (or email if no WhatsApp number is set).
- **Design tokens** (colours, type, spacing): `src/assets/css/base.css`. Site-specific styles are in `school.css` and `kids.css`.
- **Text:** `src/index.html` and `src/kids/index.html`.
