"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Award, Printer, X } from "lucide-react";

import type { StudentCertificate } from "@/services/api";

function formatCertDate(iso: string) {
  try {
    const d = new Date(iso);

    if (Number.isNaN(d.getTime())) return iso;

    return d.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function StudentCertificateCanvas({
  certificate,
}: {
  certificate: StudentCertificate;
}) {
  const formattedDate = useMemo(
    () => formatCertDate(certificate.issueDate),
    [certificate.issueDate],
  );

  return (
    <div
      className="relative overflow-hidden bg-white text-zinc-900 select-none"
      style={{
        width: "1123px",
        height: "794px",
        boxSizing: "border-box",
        fontFamily: "'Playfair Display', Georgia, 'Times New Roman', serif",
      }}
    >
      <svg
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        viewBox="0 0 1123 794"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <g id="student-corner-flag-cluster">
            <polygon fill="#01512a" points="0,0 38,0 0,38" />
            <polygon fill="#f6c90a" points="38,0 54,0 0,54 0,38" />
            <polygon fill="#e3001b" points="54,0 72,0 0,72 0,54" />
            <polygon fill="#000000" points="72,0 90,0 0,90 0,72" />
            <polygon fill="#e3001b" points="90,0 100,0 0,100 0,90" />
            <polygon fill="#f6c90a" points="100,0 108,0 0,108 0,100" />
            <polygon fill="#01512a" points="108,0 116,0 0,116 0,108" />
          </g>

          <g id="student-laurel-leaf-pair">
            <circle cx="0" cy="0" fill="#adc4b4" r="3.5" />
            <g transform="rotate(-32)">
              <path
                d="M 0,0 C -12,-20 -24,-48 0,-76 C -5,-52 -4,-25 0,0 Z"
                fill="#b2c8b6"
              />
              <path
                d="M 0,0 C 12,-20 24,-48 0,-76 C 5,-52 4,-25 0,0 Z"
                fill="#d2e4d8"
              />
              <line
                stroke="#9bb4a2"
                strokeWidth="1.2"
                x1="0"
                x2="0"
                y1="0"
                y2="-76"
              />
            </g>
            <g transform="rotate(32)">
              <path
                d="M 0,0 C -12,-20 -24,-48 0,-76 C -5,-52 -4,-25 0,0 Z"
                fill="#b2c8b6"
              />
              <path
                d="M 0,0 C 12,-20 24,-48 0,-76 C 5,-52 4,-25 0,0 Z"
                fill="#d2e4d8"
              />
              <line
                stroke="#9bb4a2"
                strokeWidth="1.2"
                x1="0"
                x2="0"
                y1="0"
                y2="-76"
              />
            </g>
            <g transform="scale(0.78) translate(0, -14)">
              <path
                d="M 0,0 C -9,-16 -18,-38 0,-58 C -4,-39 -3,-19 0,0 Z"
                fill="#b2c8b6"
              />
              <path
                d="M 0,0 C 9,-16 18,-38 0,-58 C 4,-39 3,-19 0,0 Z"
                fill="#d2e4d8"
              />
              <line
                stroke="#9bb4a2"
                strokeWidth="1"
                x1="0"
                x2="0"
                y1="0"
                y2="-58"
              />
            </g>
          </g>

          <g id="student-laurel-left-branch" opacity="0.92">
            <path
              d="M 495,650 C 330,640 195,490 202,330 C 208,195 285,128 400,108"
              fill="none"
              stroke="#adc4b4"
              strokeLinecap="round"
              strokeWidth="4"
            />
            <g transform="translate(495, 650) rotate(-86.5)">
              <use href="#student-laurel-leaf-pair" transform="scale(0.85)" />
            </g>
            <g transform="translate(408.6, 631.4) rotate(-69.4)">
              <use href="#student-laurel-leaf-pair" transform="scale(0.90)" />
            </g>
            <g transform="translate(332.3, 589.8) rotate(-53.6)">
              <use href="#student-laurel-leaf-pair" transform="scale(0.95)" />
            </g>
            <g transform="translate(270, 529.8) rotate(-38.6)">
              <use href="#student-laurel-leaf-pair" transform="scale(1.00)" />
            </g>
            <g transform="translate(225.7, 456) rotate(-23.2)">
              <use href="#student-laurel-leaf-pair" transform="scale(1.04)" />
            </g>
            <g transform="translate(203.5, 373.3) rotate(-6.5)">
              <use href="#student-laurel-leaf-pair" transform="scale(1.06)" />
            </g>
            <g transform="translate(210.8, 268.1) rotate(14.3)">
              <use href="#student-laurel-leaf-pair" transform="scale(1.05)" />
            </g>
            <g transform="translate(230.4, 216.9) rotate(28.4)">
              <use href="#student-laurel-leaf-pair" transform="scale(1.02)" />
            </g>
            <g transform="translate(260.1, 175.9) rotate(43.6)">
              <use href="#student-laurel-leaf-pair" transform="scale(0.98)" />
            </g>
            <g transform="translate(298.9, 144.4) rotate(58)">
              <use href="#student-laurel-leaf-pair" transform="scale(0.92)" />
            </g>
            <g transform="translate(345.8, 122) rotate(70.3)">
              <use href="#student-laurel-leaf-pair" transform="scale(0.86)" />
            </g>
            <g transform="translate(400, 108) rotate(80.1)">
              <use href="#student-laurel-leaf-pair" transform="scale(0.80)" />
            </g>
          </g>
        </defs>

        <rect
          fill="none"
          height="794"
          stroke="#01512a"
          strokeWidth="26"
          width="1123"
          x="0"
          y="0"
        />

        <use href="#student-corner-flag-cluster" />
        <use
          href="#student-corner-flag-cluster"
          transform="translate(1123, 0) scale(-1, 1)"
        />
        <use
          href="#student-corner-flag-cluster"
          transform="translate(0, 794) scale(1, -1)"
        />
        <use
          href="#student-corner-flag-cluster"
          transform="translate(1123, 794) scale(-1, -1)"
        />

        <polygon
          fill="none"
          points="102,20 1021,20 1103,102 1103,692 1021,774 102,774 20,692 20,102"
          stroke="#e5a00d"
          strokeWidth="2.5"
        />

        <use href="#student-laurel-left-branch" />
        <use
          href="#student-laurel-left-branch"
          transform="translate(1123, 0) scale(-1, 1)"
        />
      </svg>

      <div className="relative z-20 flex h-full w-full flex-col justify-between px-[54px] pt-[30px] pb-[22px]">
        <div>
          <div className="flex items-center justify-between px-2">
            <div className="flex h-[86px] w-32 items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="ZANU PF Emblem"
                className="h-[82px] w-auto object-contain"
                src="/zanu_pf_emblem.png"
              />
            </div>

            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <h1
                className="whitespace-nowrap text-[34px] font-black uppercase tracking-[0.04em] text-[#b91c1c]"
                style={{
                  fontFamily:
                    "'Cinzel', 'Playfair Display', Georgia, 'Times New Roman', serif",
                }}
              >
                Chitepo School of Ideology
              </h1>

              <div className="mt-1 flex items-center justify-center gap-2">
                <div className="h-[3px] w-44 rounded-full bg-gradient-to-r from-[#008738] via-[#FFCE00] via-[#D4121A] to-[#000000]" />
                <svg
                  className="h-4 w-4 text-[#f59e0b]"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" />
                </svg>
                <div className="h-[3px] w-44 rounded-full bg-gradient-to-r from-[#000000] via-[#D4121A] via-[#FFCE00] to-[#008738]" />
              </div>
            </div>

            <div className="flex h-[86px] w-32 items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Chitepo School Crest"
                className="h-[86px] w-auto object-contain"
                src="/apple-touch-icon.png"
              />
            </div>
          </div>

          <div className="mt-1 text-center">
            <h2
              className="text-[52px] font-black uppercase leading-none tracking-[0.06em] text-[#083a22]"
              style={{
                fontFamily:
                  "'Cinzel', 'Playfair Display', Georgia, 'Times New Roman', serif",
              }}
            >
              Certificate
            </h2>

            <div className="mx-auto -mt-1 flex w-72 items-center justify-center gap-3">
              <div className="h-[1.5px] flex-1 bg-[#c28b24]" />
              <span
                className="text-[32px] font-normal italic leading-none text-[#b47818]"
                style={{
                  fontFamily: "'Alex Brush', 'Brush Script MT', cursive",
                }}
              >
                of
              </span>
              <div className="h-[1.5px] flex-1 bg-[#c28b24]" />
            </div>

            <h3
              className="-mt-0.5 text-[27px] font-bold uppercase leading-tight tracking-[0.28em] text-zinc-900"
              style={{
                fontFamily:
                  "'Cinzel', 'Playfair Display', Georgia, 'Times New Roman', serif",
              }}
            >
              {certificate.certificateType || "ATTENDANCE"}
            </h3>
          </div>
        </div>

        <div className="-mt-1.5 text-center">
          <p className="text-[18px] italic text-zinc-800">
            This is to certify that
          </p>

          <div className="mx-auto mt-1 min-h-[42px] max-w-[580px]">
            <p
              className="text-[30px] font-extrabold uppercase leading-tight tracking-wide text-zinc-950"
              style={{
                fontFamily:
                  "'Playfair Display', Georgia, 'Times New Roman', serif",
              }}
            >
              {certificate.studentName}
            </p>
            <div className="mx-auto mt-0.5 w-full border-b-[1.5px] border-dotted border-zinc-700" />
          </div>

          <p className="mt-1.5 text-[17px] text-zinc-800">
            has successfully completed the
          </p>

          <h4
            className="mt-1 text-[24px] font-black uppercase tracking-wider text-[#991b1b]"
            style={{
              fontFamily:
                "'Cinzel', 'Playfair Display', Georgia, 'Times New Roman', serif",
            }}
          >
            {certificate.courseName || certificate.courseTitle}
          </h4>

          <p className="mt-1 text-[17px] text-zinc-800">
            at the{" "}
            <span className="font-extrabold text-[#065f46]">
              CHITEPO SCHOOL OF IDEOLOGY
            </span>
          </p>

          <div className="mx-auto mt-2.5 w-[440px] space-y-0.5 text-left text-[14px]">
            <div className="flex items-baseline">
              <span className="w-32 font-bold text-zinc-900">
                Certificate No.:
              </span>
              <span className="font-mono text-sm font-semibold tracking-wider text-zinc-900">
                {certificate.certificateId}
              </span>
              <span className="ml-2 flex-1 border-b border-dotted border-zinc-500" />
            </div>
            <div className="flex items-baseline">
              <span className="w-32 font-bold text-zinc-900">Held at:</span>
              <span className="text-sm font-medium text-zinc-800">
                {certificate.heldAt || "Harare Campus"}
              </span>
              <span className="ml-2 flex-1 border-b border-dotted border-zinc-500" />
            </div>
            <div className="flex items-baseline">
              <span className="w-32 font-bold text-zinc-900">Date:</span>
              <span className="text-sm font-medium text-zinc-800">
                {formattedDate}
              </span>
              <span className="ml-2 flex-1 border-b border-dotted border-zinc-500" />
            </div>
          </div>
        </div>

        <div className="flex items-end justify-between px-6 pb-2.5">
          <div className="w-56 text-center">
            <div className="relative flex h-14 w-full items-end justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Commissar Signature"
                className="-mb-1 h-14 w-auto object-contain"
                src="/sig_commissar.png"
              />
            </div>
            <div className="h-[1.5px] w-full bg-zinc-900" />
            <p className="mt-1.5 text-[14px] font-bold text-zinc-900">
              National Political Commissar
            </p>
          </div>

          <div className="relative -mb-2 flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="Official Wax Seal and Ribbon"
              className="h-[118px] w-auto object-contain drop-shadow-sm"
              src="/cert_seal_ribbon.png"
            />
          </div>

          <div className="w-56 text-center">
            <div className="relative flex h-14 w-full items-end justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Principal Signature"
                className="-mb-1 h-14 w-auto object-contain"
                src="/sig_principal.png"
              />
            </div>
            <div className="h-[1.5px] w-full bg-zinc-900" />
            <p className="mt-1.5 text-[14px] font-bold text-zinc-900">
              Principal
            </p>
            <p className="text-[12px] text-zinc-700">
              Chitepo School of Ideology
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudentCertificatePreview({
  certificate,
}: {
  certificate: StudentCertificate;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.65);

  useEffect(() => {
    const el = containerRef.current;

    if (!el) return;

    const update = () => {
      const w = el.clientWidth;

      if (w > 0) setScale(w / 1123);
    };

    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);

      return () => window.removeEventListener("resize", update);
    }

    const observer = new ResizeObserver(update);

    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="w-full">
      <div
        className="relative w-full overflow-hidden rounded-lg bg-white shadow-md ring-1 ring-slate-200"
        style={{ height: `${Math.round(794 * scale)}px` }}
      >
        <div
          style={{
            width: "1123px",
            height: "794px",
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <StudentCertificateCanvas certificate={certificate} />
        </div>
      </div>
    </div>
  );
}

export function StudentCertificateModal({
  certificate,
  onClose,
}: {
  certificate: StudentCertificate | null;
  onClose: () => void;
}) {
  if (!certificate) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm print:hidden"
        role="presentation"
        onClick={onClose}
      />
      <div
        aria-modal="true"
        className="relative z-10 flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl print:max-h-none print:max-w-none print:rounded-none print:shadow-none"
        role="dialog"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 print:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Award size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {certificate.courseName || certificate.courseTitle}
              </h2>
              <p className="text-xs text-slate-500">
                Certificate No.: {certificate.certificateId} · Issued{" "}
                {formatCertDate(certificate.issueDate)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary/90"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              Print / Save PDF
            </button>
            <button
              aria-label="Close certificate preview"
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              type="button"
              onClick={onClose}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto bg-slate-100 p-4 sm:p-6 print:overflow-visible print:bg-white print:p-0">
          <div className="print:hidden">
            <StudentCertificatePreview certificate={certificate} />
          </div>
          <div className="hidden print:block">
            <StudentCertificateCanvas certificate={certificate} />
          </div>
        </div>
      </div>
    </div>
  );
}
