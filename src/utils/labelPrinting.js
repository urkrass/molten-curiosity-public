import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';

const toBase64Svg = (svg) => {
    const encoded = window.btoa(unescape(encodeURIComponent(svg)));
    return `data:image/svg+xml;base64,${encoded}`;
};

export const buildBarcodeDataUrl = (value) => {
    if (!value || typeof document === 'undefined') return '';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    JsBarcode(svg, value, {
        format: 'CODE128',
        displayValue: false,
        height: 40,
        margin: 0
    });
    const xml = new XMLSerializer().serializeToString(svg);
    return toBase64Svg(xml);
};

export const buildQrDataUrl = async (value) => {
    if (!value) return '';
    return QRCode.toDataURL(value, {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 180
    });
};

const escapeHtml = (value) => {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

const buildLabelHtml = (label) => {
    const ghsImages = Array.isArray(label.ghsImages) ? label.ghsImages : [];
    const hazardTagsList = Array.isArray(label.hazardTags) ? label.hazardTags : [];
    const ghsHtml = ghsImages
        .map((src) => `<img src="${src}" alt="GHS" class="label-ghs" />`)
        .join('');
    const hazardTags = hazardTagsList.length
        ? hazardTagsList.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join('')
        : '<span class="tag neutral">No Hazards</span>';
    const templateKind = label.templateKind
        || ((label.itemCategory === 'Equipment' || label.itemCategory === 'Glassware') ? 'equipment' : 'chemical');

    if (templateKind === 'equipment') {
        return `
            <div class="label">
                <div class="label-header">
                    <div class="label-title">${escapeHtml(label.itemName)}</div>
                    <div class="label-sub">${escapeHtml(label.itemCategory || 'Tracked Unit')}</div>
                </div>
                <div class="label-meta">
                    <div>
                        <div class="meta-label">Internal ID</div>
                        <div class="meta-value">${escapeHtml(label.internalId || label.containerId || 'N/A')}</div>
                    </div>
                    <div>
                        <div class="meta-label">Condition</div>
                        <div class="meta-value">${escapeHtml(label.conditionState || 'New')}</div>
                    </div>
                </div>
                <div class="label-hazards">
                    <div class="label-tags">
                        ${label.serialNumber ? `<span class="tag neutral">Serial ${escapeHtml(label.serialNumber)}</span>` : '<span class="tag neutral">No serial</span>'}
                        <span class="tag neutral">${escapeHtml(label.locationName || 'Unassigned')}</span>
                    </div>
                </div>
                <div class="label-codes">
                    <div class="code-block">
                        <img src="${label.qrDataUrl}" alt="QR" />
                    </div>
                    <div class="code-block barcode">
                        <img src="${label.barcodeDataUrl}" alt="Barcode" />
                    </div>
                </div>
                <div class="label-footer">
                    <span>Item: ${escapeHtml(label.itemCategory || 'Equipment')}</span>
                    <span>Loc: ${escapeHtml(label.locationName || 'N/A')}</span>
                </div>
            </div>
        `;
    }

    return `
        <div class="label">
            <div class="label-header">
                <div class="label-title">${escapeHtml(label.itemName)}</div>
                ${label.concentration ? `<div class="label-sub">${escapeHtml(label.concentration)}</div>` : ''}
            </div>
            <div class="label-meta">
                <div>
                    <div class="meta-label">Internal ID</div>
                    <div class="meta-value">${escapeHtml(label.internalId || label.lotNumber || label.lotId)}</div>
                </div>
                <div>
                    <div class="meta-label">Expiry</div>
                    <div class="meta-value">${escapeHtml(label.expiryDate || 'N/A')}</div>
                </div>
            </div>
            <div class="label-hazards">
                <div class="label-ghs-row">${ghsHtml}</div>
                <div class="label-tags">${hazardTags}</div>
            </div>
            <div class="label-codes">
                <div class="code-block">
                    <img src="${label.qrDataUrl}" alt="QR" />
                </div>
                <div class="code-block barcode">
                    <img src="${label.barcodeDataUrl}" alt="Barcode" />
                </div>
            </div>
            <div class="label-footer">
                <span>Lot: ${escapeHtml(label.lotNumber || 'N/A')}</span>
                <span>Loc: ${escapeHtml(label.locationName || 'N/A')}</span>
            </div>
        </div>
    `;
};

export const openLabelPrintWindow = (labels, title = 'Receiving Labels') => {
    const windowUrl = 'about:blank';
    const windowName = `Print-${Date.now()}`;
    const printWindow = window.open(windowUrl, windowName, 'left=50000,top=50000,width=0,height=0');

    const labelHtml = labels.map(buildLabelHtml).join('');

    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
            <head>
                <title>${title}</title>
                <style>
                    @page { margin: 6mm; }
                    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    body {
                        margin: 0;
                        padding: 0;
                        font-family: Arial, sans-serif;
                        background: white;
                    }
                    .sheet {
                        display: grid;
                        grid-template-columns: repeat(auto-fill, 100mm);
                        gap: 6mm;
                        align-items: start;
                    }
                    .label {
                        width: 100mm;
                        height: 50mm;
                        border: 2px solid #111827;
                        padding: 8px 10px;
                        display: flex;
                        flex-direction: column;
                        justify-content: space-between;
                        background: #fff;
                    }
                    .label-header {
                        display: flex;
                        flex-direction: column;
                        gap: 2px;
                    }
                    .label-title {
                        font-weight: 800;
                        font-size: 12pt;
                        color: #111827;
                        line-height: 1.1;
                    }
                    .label-sub {
                        font-size: 9pt;
                        color: #4b5563;
                        text-transform: uppercase;
                        letter-spacing: 0.04em;
                    }
                    .label-meta {
                        display: flex;
                        justify-content: space-between;
                        margin-top: 4px;
                    }
                    .meta-label {
                        font-size: 6pt;
                        text-transform: uppercase;
                        color: #6b7280;
                        font-weight: 700;
                    }
                    .meta-value {
                        font-size: 9pt;
                        font-weight: 700;
                        color: #111827;
                    }
                    .label-hazards {
                        display: flex;
                        justify-content: space-between;
                        gap: 8px;
                        margin-top: 4px;
                    }
                    .label-ghs-row {
                        display: flex;
                        gap: 4px;
                        align-items: center;
                    }
                    .label-ghs {
                        width: 16mm;
                        height: 16mm;
                        object-fit: contain;
                        border: 2px solid #dc2626;
                    }
                    .label-tags {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 3px;
                        align-items: flex-start;
                    }
                    .tag {
                        font-size: 6pt;
                        font-weight: 700;
                        text-transform: uppercase;
                        background: #fee2e2;
                        color: #b91c1c;
                        padding: 2px 4px;
                        border-radius: 3px;
                    }
                    .tag.neutral {
                        background: #e5e7eb;
                        color: #374151;
                    }
                    .label-codes {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-top: 4px;
                    }
                    .code-block img {
                        width: 18mm;
                        height: 18mm;
                    }
                    .code-block.barcode img {
                        width: 48mm;
                        height: 12mm;
                    }
                    .label-footer {
                        display: flex;
                        justify-content: space-between;
                        font-size: 6pt;
                        font-weight: 700;
                        text-transform: uppercase;
                        color: #374151;
                    }
                </style>
            </head>
            <body>
                <div class="sheet">${labelHtml}</div>
            </body>
        </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
        printWindow.print();
        printWindow.close();
    }, 400);
};
