Office Parts Picker app source (office site, same UI as v2.3 Nov 19).

This is the office copy. It reads orders from the public GitHub repository
Bowfinger-Office/bowfinger-picker-orders (file orders.json). It does not use
the live tablet repo grokou812/bowfinger-picker-orders or the textdb backup.

After npm install in the parent folder, ingest_invoice.py can parse invoice PDFs.
Rebuild data.js from ../locations.csv with: python3 ../build_app.py
Publish new orders with ../publish_orders.sh (office repo only).
