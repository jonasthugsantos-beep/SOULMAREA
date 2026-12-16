import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Star, Trash2, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { uploadMediaFile } from '../../services/apiService';

interface MultiImageUploaderProps {
  images: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
  label?: string;
  allowInlineFallback?: boolean;
}

export function MultiImageUploader({
  images,
  onChange,
  multiple = true,
  label = 'Fotografias',
  allowInlineFallback = false,
}: MultiImageUploaderProps) {
  const { showToast } = useStore();
  const [uploading, setUploading] = useState(false);
  const [manualUrl, setManualUrl] = useState('');

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    try {
      const files = Array.from(fileList);
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const res = await uploadMediaFile(file, { allowInlineFallback });
        uploadedUrls.push(res.url);
      }
      if (multiple) {
        onChange([...images, ...uploadedUrls].slice(0, 15));
      } else {
        onChange([uploadedUrls[0]]);
      }
      showToast(`${uploadedUrls.length} imagem(ns) enviada(s).`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar imagem.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function handleAddUrl() {
    const trimmed = manualUrl.trim();
    if (!trimmed) return;
    if (multiple) {
      onChange([...images, trimmed].slice(0, 15));
    } else {
      onChange([trimmed]);
    }
    setManualUrl('');
  }

  function moveImage(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= images.length) return;
    const copy = [...images];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange(copy);
  }

  function setAsPrimary(index: number) {
    if (index === 0) return;
    const copy = [...images];
    const [picked] = copy.splice(index, 1);
    onChange([picked, ...copy]);
  }

  function removeImage(index: number) {
    onChange(images.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs uppercase tracking-wider text-[#5C6168] font-medium">
          {label} ({images.length})
        </label>
        <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#1F2328] text-white text-[11px] tracking-wider uppercase cursor-pointer hover:bg-[#009BA8] transition-colors">
          <Upload className="w-3.5 h-3.5" />
          <span>{uploading ? 'Enviando...' : 'Enviar arquivos'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple={multiple}
            disabled={uploading}
            onChange={handleFiles}
            className="hidden"
          />
        </label>
      </div>

      <div className="flex gap-2">
        <input
          type="url"
          value={manualUrl}
          onChange={(e) => setManualUrl(e.target.value)}
          placeholder="Ou cole URL direta de imagem..."
          className="flex-1 bg-white border border-black/20 px-3 py-1.5 text-xs focus:outline-none"
        />
        <button
          type="button"
          onClick={handleAddUrl}
          className="px-3 py-1.5 border border-black/20 text-xs uppercase tracking-wider hover:bg-black/5"
        >
          Adicionar URL
        </button>
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {images.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className={`border bg-white p-1.5 space-y-1.5 ${
                idx === 0 ? 'border-[#009BA8]' : 'border-black/15'
              }`}
            >
              <div className="relative aspect-[3/4] bg-[#EFE6DD] overflow-hidden">
                <img
                  src={url}
                  alt={`Preview ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {idx === 0 && (
                  <span className="absolute top-1.5 left-1.5 bg-[#009BA8] text-white text-[9px] uppercase tracking-wider px-1.5 py-0.5">
                    Principal
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-1 text-[#5C6168]">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Mover para esquerda"
                    onClick={() => moveImage(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 hover:text-[#1F2328] disabled:opacity-30"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Mover para direita"
                    onClick={() => moveImage(idx, 1)}
                    disabled={idx === images.length - 1}
                    className="p-1 hover:text-[#1F2328] disabled:opacity-30"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {idx !== 0 && (
                    <button
                      type="button"
                      title="Definir como principal"
                      onClick={() => setAsPrimary(idx)}
                      className="p-1 hover:text-[#009BA8]"
                    >
                      <Star className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Excluir"
                    onClick={() => removeImage(idx)}
                    className="p-1 hover:text-[#D93879]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
