"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LuImagePlus, LuX, LuSparkles, LuLoaderCircle, LuShieldCheck } from "react-icons/lu";
import { useSettingsStore } from "@/lib/stores/settings-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ProductImage {
  id: string;
  file: File;
  preview: string;
}

const MAX_IMAGES = 8;
const MAX_FILE_BYTES = 20 * 1024 * 1024;

export default function AffiliateStudioPage() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const previewUrls = useRef<Set<string>>(new Set());
  const llm = useSettingsStore((state) => state.llm);
  const [productName, setProductName] = useState("");
  const [notes, setNotes] = useState("");
  const [images, setImages] = useState<ProductImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  const llmReady = Boolean(llm.apiKey.trim() && llm.baseUrl.trim() && llm.model.trim());

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current.clear();
  }, []);

  const addFiles = (files: FileList | File[]) => {
    setError("");
    const accepted: ProductImage[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) {
        setError("Fail yang dipilih bukan imej. Gunakan JPG, PNG atau WebP.");
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setError(`${file.name} melebihi had 20MB.`);
        continue;
      }
      if (images.length + accepted.length >= MAX_IMAGES) break;
      const preview = URL.createObjectURL(file);
      previewUrls.current.add(preview);
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        preview,
      });
    }
    if (images.length + accepted.length >= MAX_IMAGES) {
      setError("Maksimum 8 screenshot untuk satu produk.");
    }
    if (accepted.length) setImages((current) => [...current, ...accepted]);
  };

  const removeImage = (id: string) => {
    setImages((current) => {
      const removed = current.find((image) => image.id === id);
      if (removed) {
        URL.revokeObjectURL(removed.preview);
        previewUrls.current.delete(removed.preview);
      }
      return current.filter((image) => image.id !== id);
    });
  };

  const generate = async () => {
    if (!images.length || !llmReady || busy) return;
    setBusy(true);
    setError("");
    try {
      setProgress("Menyediakan projek...");
      const createResponse = await fetch("/api/project", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: productName.trim() || "Produk TikTok Affiliate",
          productName: productName.trim(),
          productDescription: notes.trim(),
          productImages: [],
          videoMode: "product_closeup",
        }),
      });
      const projectPayload = await createResponse.json().catch(() => ({}));
      if (!createResponse.ok || !projectPayload.id) {
        throw new Error(projectPayload.error || "Tidak dapat mencipta projek.");
      }

      setProgress("Memuat naik screenshot produk...");
      const formData = new FormData();
      images.forEach((image) => formData.append("files", image.file));
      formData.append("projectId", projectPayload.id);
      const uploadResponse = await fetch("/api/upload", { method: "POST", body: formData });
      const uploadPayload = await uploadResponse.json().catch(() => ({}));
      if (!uploadResponse.ok || !Array.isArray(uploadPayload.paths) || !uploadPayload.paths.length) {
        throw new Error(uploadPayload.error || "Screenshot gagal dimuat naik.");
      }

      await fetch(`/api/project/${projectPayload.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productImages: uploadPayload.paths }),
      });

      setProgress("Menganalisis produk dan menulis 3 skrip...");
      const scriptResponse = await fetch("/api/llm/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: projectPayload.id,
          productName: productName.trim(),
          productDescription: notes.trim(),
          targetDuration: 30,
          styleType: "custom",
          videoMode: "product_closeup",
          platforms: "tiktok",
          productImages: uploadPayload.paths,
          malaysiaAffiliate: true,
          llmConfig: {
            baseUrl: llm.baseUrl,
            apiKey: llm.apiKey,
            model: llm.model,
            visionModel: llm.visionModel,
          },
        }),
      });
      const scriptPayload = await scriptResponse.json().catch(() => ({}));
      if (!scriptResponse.ok) {
        throw new Error(scriptPayload.error || "Penjanaan skrip gagal. Semak konfigurasi AI anda.");
      }

      router.push(`/project/${projectPayload.id}/script`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Ralat tidak dijangka. Cuba sekali lagi.");
      setBusy(false);
      setProgress("");
    }
  };

  return (
    <div className="min-h-screen grid-bg">
      <main className="mx-auto w-full max-w-3xl px-5 py-10 md:px-8">
        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <LuSparkles className="h-3.5 w-3.5" />
            TIKTOK AFFILIATE · MALAYSIA
          </div>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Affiliate Script Studio</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
            Masukkan nama produk dan screenshot daripada listing. AI akan baca maklumat yang kelihatan dan hasilkan 3 angle skrip Bahasa Melayu Malaysia.
          </p>
        </div>

        <section className="rounded-2xl border border-border/70 bg-card/80 p-5 shadow-xl md:p-7">
          <div className="space-y-5">
            <div>
              <label htmlFor="product-name" className="mb-2 block text-sm font-medium">Nama produk <span className="font-normal text-muted-foreground">(pilihan — boleh dikesan daripada screenshot)</span></label>
              <Input
                id="product-name"
                value={productName}
                onChange={(event) => setProductName(event.target.value)}
                placeholder="Contoh: OnTheGo Pure Protein ISO+"
                disabled={busy}
                className="h-11"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-sm font-medium">Screenshot produk</label>
                <span className="text-xs text-muted-foreground">{images.length}/{MAX_IMAGES} imej</span>
              </div>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(event) => {
                  if (event.target.files) addFiles(event.target.files);
                  event.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={busy || images.length >= MAX_IMAGES}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (!busy) addFiles(event.dataTransfer.files);
                }}
                className="flex min-h-40 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/20 px-5 py-7 text-center transition-colors hover:border-primary/60 hover:bg-primary/5 disabled:opacity-50"
              >
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><LuImagePlus className="h-6 w-6" /></span>
                <span className="text-sm font-semibold">Klik untuk upload atau drag screenshot ke sini</span>
                <span className="mt-1 text-xs text-muted-foreground">JPG, PNG, WebP · Maksimum 8 imej · 20MB setiap imej</span>
              </button>

              {images.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {images.map((image, index) => (
                    <div key={image.id} className="group relative overflow-hidden rounded-lg border border-border bg-muted">
                      <img src={image.preview} alt={`Screenshot produk ${index + 1}`} className="aspect-square w-full object-cover" />
                      <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">{index + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeImage(image.id)}
                        disabled={busy}
                        aria-label="Buang screenshot"
                        className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white opacity-100 transition-opacity hover:bg-red-500 sm:opacity-0 sm:group-hover:opacity-100"
                      ><LuX className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="product-notes" className="mb-2 block text-sm font-medium">Fakta tambahan <span className="font-normal text-muted-foreground">(pilihan)</span></label>
              <textarea
                id="product-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={busy}
                rows={3}
                placeholder="Masukkan fakta yang screenshot tidak tunjukkan, contohnya pengalaman sebenar atau spesifikasi yang telah disahkan."
                className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2.5 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              />
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-border/70 bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">
              <LuShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <span>Maklumat yang kelihatan pada screenshot dianggap sebagai dakwaan listing, bukan fakta yang disahkan. AI tidak sepatutnya mereka bahan, sijil, harga, diskaun, testimoni atau keputusan penggunaan.</span>
            </div>

            {!llmReady && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
                <p className="font-medium text-amber-200">Konfigurasi AI belum lengkap.</p>
                <p className="mt-1 text-xs text-amber-200/80">Sambungkan model LLM yang menyokong analisis imej untuk membaca screenshot dan menjana skrip.</p>
                <Link href="/settings?tab=llm" className="mt-2 inline-flex text-sm font-semibold text-amber-200 underline underline-offset-4">Buka tetapan AI</Link>
              </div>
            )}

            {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

            <Button
              onClick={generate}
              disabled={busy || !llmReady || images.length === 0}
              className="h-12 w-full text-base font-semibold"
            >
              {busy ? <><LuLoaderCircle className="mr-2 h-5 w-5 animate-spin" />{progress || "Sedang menjana..."}</> : <><LuSparkles className="mr-2 h-5 w-5" />Analisis produk & Jana 3 Skrip</>}
            </Button>
            <p className="text-center text-xs text-muted-foreground">Format 30 saat · 5 beat retention · 3 angle berbeza · Bahasa Melayu Malaysia</p>
          </div>
        </section>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Projek video dan ciri penyuntingan ClipForge masih tersedia melalui <Link href="/projects" className="underline underline-offset-4">senarai projek</Link>.
        </p>
      </main>
    </div>
  );
}
