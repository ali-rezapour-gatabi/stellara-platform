# STELLARA — منابع علمی و اعتبار تصاویر سیارات

تمام بافت‌های سیاره‌ای محلی در `public/textures/` بر اساس تصاویر و داده‌های مأموریت‌های واقعی **NASA**، **JPL** و **ESA** گردآوری شده‌اند.

## جدول منابع و مجوزها

| فایل | جرم | ابعاد | منبع اصلی و مأموریت | مجوز |
|---|---|---|---|---|
| `earth_day.jpg` | زمین (نقشه‌ی روز) | 2048×1024 | NASA Blue Marble / MODIS (از مخزن Three.js) | Public Domain (NASA) |
| `earth_night.png` | زمین (چراغ‌های شب) | 2048×1024 | NASA DMSP/VIIRS Black Marble (از مخزن Three.js) | Public Domain (NASA) |
| `earth_clouds.png` | زمین (ابرها) | 1024×512 | NASA Visible Earth Clouds (از مخزن Three.js) | Public Domain (NASA) |
| `earth_normal.jpg` | زمین (نقشه‌ی نرمال توپوگرافی) | 2048×1024 | SRTM/GEBCO Elevation (از مخزن Three.js) | Public Domain (NASA) |
| `earth_specular.jpg` | زمین (ماسک اقیانوس‌ها) | 2048×1024 | NASA Ocean/Land Mask (از مخزن Three.js) | Public Domain (NASA) |
| `moon.jpg` | ماه | 2048×1024 | NASA/GSFC LRO LROC & LOLA (via Solar System Scope) | CC BY 4.0 |
| `mercury.jpg` | عطارد | 2048×1024 | NASA/JPL/JHUAPL MESSENGER (via Solar System Scope) | CC BY 4.0 |
| `venus.jpg` | زهره (رادار سطح) | 2048×1024 | NASA/JPL Magellan (via Solar System Scope) | CC BY 4.0 |
| `venus_atmosphere.jpg` | زهره (ابرهای مرئی) | 2048×1024 | NASA/ESA Mariner / Pioneer / Venus Express (via Solar System Scope) | CC BY 4.0 |
| `mars.jpg` | مریخ | 2048×1024 | NASA/JPL Viking & MGS/MOLA (via Solar System Scope) | CC BY 4.0 |
| `jupiter.jpg` | مشتری | 2048×1024 | NASA/JPL Voyager, Cassini & Hubble (via Solar System Scope) | CC BY 4.0 |
| `saturn.jpg` | زحل | 2048×1024 | NASA/JPL-Caltech/SSI/ESA Cassini-Huygens (via Solar System Scope) | CC BY 4.0 |
| `saturn_ring.png` | حلقه‌های زحل (RGBA) | 2048×125 | NASA/JPL/ESA Cassini-Huygens (via Solar System Scope) | CC BY 4.0 |
| `uranus.jpg` | اورانوس | 2048×1024 | NASA/JPL Voyager 2 (via Solar System Scope) | CC BY 4.0 |
| `neptune.jpg` | نپتون | 2048×1024 | NASA/JPL Voyager 2 & Hubble (via Solar System Scope) | CC BY 4.0 |
| `sun.jpg` | خورشید (فتوسفر) | 2048×1024 | NASA SDO (via Solar System Scope) | CC BY 4.0 |

## داده‌های علمی پارامتری

مقادیر زیر مستقیماً از **NASA NSSDCA Planetary Fact Sheet** گرفته شده‌اند:
- نیم‌قطر بزرگ مدار (`a`)، خروج از مرکز (`ecc`)، شیب مداری (`inclDeg`)، طول گره صعودی (`omegaDeg`) و طول حضیض (`periDeg`)
- دوره‌ی مداری نجومی (`period`) و دوره‌ی چرخش محوری (`spinH`)
- انحراف محور واقعی (`tiltDeg`) از جمله چرخش پس‌رو زهره (`177.36°`) و خوابیده بودن اورانوس (`97.77°`)
- پخ‌شدگی قطبی غول‌های گازی (`oblateness`) و نسبت واقعی شعاع‌ها (`relRadius`)
- آلبدوی باند (`albedo`) و نسبت‌های شعاعی حلقه‌های زحل (`1.24` تا `2.33` شعاع استوایی)

## تفکیک جلوه‌های هنری و ساده‌سازی‌های بصری

- فاصله‌های مداری در نمای منظومه‌ی شمسی برای خوانایی فشرده شده‌اند.
- در حالت پیش‌فرض اندازه‌ی سیارات فشرده است؛ با دکمه‌ی **«نسبت واقعی شعاع»** نسبت حقیقی اندازه‌ی سیارات به یکدیگر نمایش داده می‌شود.
- پراکندگی جوی (Rayleigh/Mie) به‌صورت تقریب تک‌پراکندگی (Single-Scattering) در شیدر GLSL محاسبه می‌شود.
- برجستگی دهانه‌های عطارد، ماه و مریخ با مشتق مکانی روشنایی تکسچر (screen-space bump) بازسازی شده است.
- حلقه‌های بسیار کم‌نور اورانوس و کمربند سیارک‌ها بازسازی رویه‌ای بر اساس شعاع‌های واقعی Voyager 2 و کمربند اصلی (۲٫۲–۳٫۲ AU) هستند.
