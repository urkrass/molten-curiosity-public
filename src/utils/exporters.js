import { jsPDF } from 'jspdf';

const sanitizeValue = (value) => {
    if (value === null || value === undefined) return '';
    return String(value);
};

export const downloadCsv = ({ filename, headers = [], rows = [] }) => {
    const csv = [headers, ...rows]
        .map((row) => row.map((value) => `"${sanitizeValue(value).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

const drawTable = (doc, { columns, rows, startY }) => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 36;
    const usableWidth = pageWidth - (margin * 2);
    const columnWidth = Math.max(40, usableWidth / columns.length);
    const widths = columns.map((col) => col.width || columnWidth);
    const lineHeight = 12;
    let y = startY;

    const drawHeader = () => {
        doc.setFont('helvetica', 'bold');
        columns.forEach((col, index) => {
            const x = margin + widths.slice(0, index).reduce((sum, w) => sum + w, 0);
            doc.text(sanitizeValue(col.label), x, y);
        });
        doc.setFont('helvetica', 'normal');
        y += lineHeight;
        doc.setLineWidth(0.5);
        doc.line(margin, y - 6, pageWidth - margin, y - 6);
    };

    drawHeader();

    rows.forEach((row) => {
        const cellLines = row.map((cell, index) => {
            const x = margin + widths.slice(0, index).reduce((sum, w) => sum + w, 0);
            const wrapWidth = widths[index] - 4;
            const text = doc.splitTextToSize(sanitizeValue(cell), wrapWidth);
            return { x, text };
        });

        const maxLines = Math.max(...cellLines.map((cell) => cell.text.length));
        const rowHeight = maxLines * lineHeight;

        if (y + rowHeight > pageHeight - margin) {
            doc.addPage();
            y = margin;
            drawHeader();
        }

        cellLines.forEach((cell) => {
            cell.text.forEach((line, lineIndex) => {
                doc.text(line, cell.x, y + (lineIndex * lineHeight));
            });
        });

        y += rowHeight;
    });

    return y;
};

export const downloadPdf = ({
    title,
    filename,
    columns = [],
    rows = [],
    meta = []
}) => {
    const doc = new jsPDF({ orientation: columns.length > 5 ? 'landscape' : 'portrait' });
    const margin = 36;
    let y = margin;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(sanitizeValue(title), margin, y);
    y += 16;

    if (meta.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        meta.forEach((line) => {
            doc.text(sanitizeValue(line), margin, y);
            y += 12;
        });
        y += 4;
    }

    doc.setFontSize(9);
    drawTable(doc, { columns, rows, startY: y });
    doc.save(filename);
};
