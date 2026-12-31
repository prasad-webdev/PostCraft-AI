import { CarouselElement, CarouselSlideDto } from '@postcraft/shared';

const SLIDE_W = 1080;
const SLIDE_H = 1350;

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(118,87,232,${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: 'left' | 'center' | 'right',
) {
  const paragraphs = text.split('\n');
  let curY = y;

  for (const para of paragraphs) {
    const words = para.split(' ');
    let line = '';

    for (let i = 0; i < words.length; i++) {
      const testLine = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        const drawX = align === 'center' ? x + maxWidth / 2 : align === 'right' ? x + maxWidth : x;
        ctx.fillText(line, drawX, curY);
        line = words[i];
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }

    const drawX = align === 'center' ? x + maxWidth / 2 : align === 'right' ? x + maxWidth : x;
    ctx.fillText(line, drawX, curY);
    curY += lineHeight;
  }
}

async function drawElement(ctx: CanvasRenderingContext2D, el: CarouselElement) {
  ctx.save();

  if (el.type === 'shape') {
    ctx.fillStyle = hexToRgba(el.fillColor || '#7657E8', el.opacity ?? 1);
    if (el.shapeKind === 'circle') {
      ctx.beginPath();
      ctx.ellipse(
        el.x + el.width / 2,
        el.y + el.height / 2,
        el.width / 2,
        el.height / 2,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    } else if (el.shapeKind === 'pill') {
      const radius = Math.min(el.height / 2, el.width / 2);
      ctx.beginPath();
      ctx.roundRect(el.x, el.y, el.width, el.height, radius);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.roundRect(el.x, el.y, el.width, el.height, 20);
      ctx.fill();
    }
  } else if (el.type === 'text') {
    const fontSize = el.fontSize || 34;
    const fontWeight = el.fontWeight === 'bold' ? '700' : '400';
    const fontFamily = el.fontFamily || 'Plus Jakarta Sans, sans-serif';
    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    ctx.fillStyle = el.color || '#24213A';
    ctx.textBaseline = 'top';
    ctx.textAlign = el.align || 'left';
    drawWrappedText(
      ctx,
      el.text || '',
      el.x,
      el.y,
      el.width,
      Math.round(fontSize * 1.35),
      el.align || 'left',
    );
  } else if (el.type === 'icon') {
    ctx.fillStyle = hexToRgba(el.fillColor || '#7657E8', 0.16);
    ctx.beginPath();
    ctx.roundRect(el.x, el.y, el.width, el.height, 24);
    ctx.fill();
    ctx.fillStyle = el.color || '#7657E8';
    ctx.font = `700 ${Math.round(el.height * 0.45)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const symbolMap: Record<string, string> = {
      sparkles: '✦',
      shield: '🛡',
      code: '</>',
      rocket: '▲',
      check: '✓',
      layers: '❖',
    };
    ctx.fillText(
      symbolMap[el.iconName || 'sparkles'] || '✦',
      el.x + el.width / 2,
      el.y + el.height / 2,
    );
  } else if (el.type === 'image' && el.imageUrl) {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.drawImage(img, el.x, el.y, el.width, el.height);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = el.imageUrl!;
    });
  }

  ctx.restore();
}

export async function renderSlideToCanvas(slide: CarouselSlideDto): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = SLIDE_W;
  canvas.height = SLIDE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.fillStyle = slide.backgroundColor || '#FFFFFF';
  ctx.fillRect(0, 0, SLIDE_W, SLIDE_H);

  for (const el of slide.elements) {
    await drawElement(ctx, el);
  }

  return canvas;
}

export async function exportSlideAsPng(slide: CarouselSlideDto, filename: string) {
  const canvas = await renderSlideToCanvas(slide);
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.png`;
  link.click();
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function exportCarouselAsPdf(slides: CarouselSlideDto[], filename: string) {
  if (slides.length === 0) return;

  // Build valid PDF 1.4 with DCTDecode JPEG streams per slide
  const pageWidthPt = 540;
  const pageHeightPt = 675; // 4:5 aspect ratio

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    bytePos += b.length;
  };

  pushStr('%PDF-1.4\n');

  // Object 1: Catalog, Object 2: Pages
  const pageObjIds: number[] = [];
  let nextObjId = 3;

  const slideAssets: Array<{
    jpegBytes: Uint8Array;
    imgObjId: number;
    contentObjId: number;
    pageObjId: number;
  }> = [];

  for (const slide of slides) {
    const canvas = await renderSlideToCanvas(slide);
    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const jpegBytes = base64ToBytes(jpegDataUrl.split(',')[1]);
    const imgObjId = nextObjId++;
    const contentObjId = nextObjId++;
    const pageObjId = nextObjId++;
    pageObjIds.push(pageObjId);
    slideAssets.push({ jpegBytes, imgObjId, contentObjId, pageObjId });
  }

  // Write Catalog (1)
  offsets[1] = bytePos;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Write Pages (2)
  offsets[2] = bytePos;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`,
  );

  for (let i = 0; i < slideAssets.length; i++) {
    const asset = slideAssets[i];
    const imgName = `/Im${i + 1}`;

    offsets[asset.imgObjId] = bytePos;
    pushStr(
      `${asset.imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${SLIDE_W} /Height ${SLIDE_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${asset.jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(asset.jpegBytes);
    pushStr('\nendstream\nendobj\n');

    const contentStream = `q\n${pageWidthPt} 0 0 ${pageHeightPt} 0 0 cm\n${imgName} Do\nQ\n`;
    offsets[asset.contentObjId] = bytePos;
    pushStr(
      `${asset.contentObjId} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`,
    );

    offsets[asset.pageObjId] = bytePos;
    pushStr(
      `${asset.pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidthPt} ${pageHeightPt}] /Resources << /XObject << ${imgName} ${asset.imgObjId} 0 R >> >> /Contents ${asset.contentObjId} 0 R >>\nendobj\n`,
    );
  }

  const xrefPos = bytePos;
  const totalObjs = nextObjId;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let id = 1; id < totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`,
  );

  const blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}
