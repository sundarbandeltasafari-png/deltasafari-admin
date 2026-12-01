"use client";
import React, { useState, useRef, useEffect } from 'react';

/**
 * Unified Multi-Media Uploader for Packages (Add & Edit)
 * Separately tracks existing server assets vs newly added File uploads
 * so deleting previous images or newly added images never corrupts indices or crashes.
 */
export default function MediaUpload({
  setImages,
  setVideos,
  images = [],
  videos = [],
  assets = [],
  setDeletedAssets,
  deletedAssets = []
}) {
  const [existingImages, setExistingImages] = useState([]);
  const [existingVideos, setExistingVideos] = useState([]);
  const [newImagePreviews, setNewImagePreviews] = useState([]); // [{ file, url }]
  const [newVideoPreviews, setNewVideoPreviews] = useState([]); // [{ file, url }]
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [isDraggingVideo, setIsDraggingVideo] = useState(false);

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const blobUrlsRef = useRef([]);

  // Sync existing assets whenever assets prop loads/changes
  useEffect(() => {
    const deletedIds = new Set((deletedAssets || []).map((a) => a?.id).filter(Boolean));
    const deletedPaths = new Set((deletedAssets || []).map((a) => a?.path).filter(Boolean));
    const list = Array.isArray(assets) ? assets : [];

    const imgs = list.filter(
      (a) =>
        a &&
        a.path &&
        (Number(a.type) === 1 || a.type === null || a.type === undefined) &&
        !deletedIds.has(a.id) &&
        !deletedPaths.has(a.path)
    );
    const vids = list.filter(
      (a) =>
        a &&
        a.path &&
        Number(a.type) === 2 &&
        !deletedIds.has(a.id) &&
        !deletedPaths.has(a.path)
    );

    setExistingImages(imgs);
    setExistingVideos(vids);
  }, [assets, deletedAssets]);

  // Cleanup all created blob URLs only on unmount
  useEffect(() => {
    return () => {
      blobUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch (e) {}
      });
    };
  }, []);

  const resolveServerUrl = (rawPath) => {
    if (!rawPath || typeof rawPath !== 'string') return '';
    const cleaned = rawPath.replace(/\\/g, '/').trim();
    if (cleaned.startsWith('http://') || cleaned.startsWith('https://') || cleaned.startsWith('blob:')) {
      return cleaned;
    }
    const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3002/').replace(/\/+$/, '');
    return `${base}/${cleaned.replace(/^\/+/, '')}`;
  };

  // Unified multi-file handler
  const handleFiles = (fileList, type) => {
    if (!fileList || fileList.length === 0) return;

    const newFiles = Array.from(fileList);
    const entries = newFiles.map((file) => {
      const url = URL.createObjectURL(file);
      blobUrlsRef.current.push(url);
      return { file, url };
    });

    if (type === "image") {
      setImages((prev) => [...(Array.isArray(prev) ? prev : []), ...newFiles]);
      setNewImagePreviews((prev) => [...prev, ...entries]);
    } else if (type === "video") {
      setVideos((prev) => [...(Array.isArray(prev) ? prev : []), ...newFiles]);
      setNewVideoPreviews((prev) => [...prev, ...entries]);
    }
  };

  const onDrop = (e, type) => {
    e.preventDefault();
    if (type === 'image') {
      setIsDraggingImage(false);
      handleFiles(e.dataTransfer.files, 'image');
    } else {
      setIsDraggingVideo(false);
      handleFiles(e.dataTransfer.files, 'video');
    }
  };

  // Remove an existing asset stored in DB
  const removeExistingAsset = (asset, type, e) => {
    e.stopPropagation();
    if (typeof setDeletedAssets === 'function') {
      setDeletedAssets((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        const already = list.some((item) => (asset.id && item?.id === asset.id) || item?.path === asset.path);
        return already ? list : [...list, asset];
      });
    }
    if (type === 'image') {
      setExistingImages((prev) => prev.filter((item) => (asset.id ? item.id !== asset.id : item.path !== asset.path)));
    } else {
      setExistingVideos((prev) => prev.filter((item) => (asset.id ? item.id !== asset.id : item.path !== asset.path)));
    }
  };

  // Remove a newly added local File before submit
  const removeNewFile = (indexToRemove, type, e) => {
    e.stopPropagation();
    if (type === 'image') {
      const target = newImagePreviews[indexToRemove];
      if (target?.url) {
        try { URL.revokeObjectURL(target.url); } catch (err) {}
      }
      setNewImagePreviews((prev) => prev.filter((_, idx) => idx !== indexToRemove));
      setImages((prev) => (Array.isArray(prev) ? prev.filter((_, idx) => idx !== indexToRemove) : []));
    } else {
      const target = newVideoPreviews[indexToRemove];
      if (target?.url) {
        try { URL.revokeObjectURL(target.url); } catch (err) {}
      }
      setNewVideoPreviews((prev) => prev.filter((_, idx) => idx !== indexToRemove));
      setVideos((prev) => (Array.isArray(prev) ? prev.filter((_, idx) => idx !== indexToRemove) : []));
    }
  };

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-header bg-white py-3">
        <h6 className="mb-0 fw-bold">Media Assets</h6>
      </div>
      <div className="card-body">

        {/* MULTIPLE IMAGES UPLOAD */}
        <div className="mb-4">
          <label className="form-label fw-semibold small">Featured Images</label>
          <div
            className={`upload-zone rounded border-2 border-dashed p-4 text-center ${
              isDraggingImage ? 'bg-primary-subtle border-primary' : 'bg-light'
            }`}
            onDragOver={(e) => { e.preventDefault(); setIsDraggingImage(true); }}
            onDragLeave={() => setIsDraggingImage(false)}
            onDrop={(e) => onDrop(e, 'image')}
            onClick={() => imageInputRef.current?.click()}
            style={{ cursor: 'pointer', transition: 'all 0.2s' }}
          >
            <div className="py-2">
              <i className="bi bi-images text-muted fs-2"></i>
              <p className="small mb-0 text-muted">Drag images here or click to upload multiple files</p>
            </div>
            <input
              type="file"
              ref={imageInputRef}
              hidden
              multiple
              accept="image/*,.ico,.svg"
              onChange={(e) => {
                handleFiles(e.target.files, 'image');
                e.target.value = '';
              }}
            />
          </div>

          {/* Image Previews Grid (Existing + New) */}
          {(existingImages.length > 0 || newImagePreviews.length > 0) && (
            <div className="row g-2 mt-2">
              {existingImages.map((asset, index) => (
                <div key={`existing-img-${asset.id || index}`} className="col-4 col-sm-3 position-relative">
                  <div className="ratio ratio-1x1 border rounded overflow-hidden bg-dark">
                    <img
                      src={resolveServerUrl(asset.path)}
                      className="img-fluid object-fit-cover"
                      alt={`Existing Image ${index + 1}`}
                    />
                  </div>
                  <button
                    type="button"
                    title="Delete image"
                    className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0 m-1 p-0 d-flex align-items-center justify-content-center shadow-sm"
                    style={{ width: '24px', height: '24px', fontSize: '14px', lineHeight: 1, zIndex: 2 }}
                    onClick={(e) => removeExistingAsset(asset, 'image', e)}
                  >
                    ×
                  </button>
                </div>
              ))}

              {newImagePreviews.map((item, index) => (
                <div key={`new-img-${index}-${item.url}`} className="col-4 col-sm-3 position-relative">
                  <div className="ratio ratio-1x1 border border-primary rounded overflow-hidden bg-dark">
                    <img
                      src={item.url}
                      className="img-fluid object-fit-cover"
                      alt={`New Image ${index + 1}`}
                    />
                  </div>
                  <span
                    className="badge bg-primary position-absolute bottom-0 start-0 m-1"
                    style={{ fontSize: '9px', zIndex: 2 }}
                  >
                    New
                  </span>
                  <button
                    type="button"
                    title="Remove image"
                    className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0 m-1 p-0 d-flex align-items-center justify-content-center shadow-sm"
                    style={{ width: '24px', height: '24px', fontSize: '14px', lineHeight: 1, zIndex: 2 }}
                    onClick={(e) => removeNewFile(index, 'image', e)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* MULTIPLE VIDEOS UPLOAD */}
        <div className="mb-0">
          <label className="form-label fw-semibold small">Featured Videos</label>
          <div
            className={`upload-zone rounded border-2 border-dashed p-4 text-center ${
              isDraggingVideo ? 'bg-primary-subtle border-primary' : 'bg-light'
            }`}
            onDragOver={(e) => { e.preventDefault(); setIsDraggingVideo(true); }}
            onDragLeave={() => setIsDraggingVideo(false)}
            onDrop={(e) => onDrop(e, 'video')}
            onClick={() => videoInputRef.current?.click()}
            style={{ cursor: 'pointer', transition: 'all 0.2s' }}
          >
            <div className="py-2">
              <i className="bi bi-play-btn text-muted fs-2"></i>
              <p className="small mb-0 text-muted">Drag videos here or click to upload multiple files</p>
            </div>
            <input
              type="file"
              ref={videoInputRef}
              hidden
              multiple
              accept="video/*"
              onChange={(e) => {
                handleFiles(e.target.files, 'video');
                e.target.value = '';
              }}
            />
          </div>

          {/* Video Previews Grid (Existing + New) */}
          {(existingVideos.length > 0 || newVideoPreviews.length > 0) && (
            <div className="row g-2 mt-2">
              {existingVideos.map((asset, index) => (
                <div key={`existing-vid-${asset.id || index}`} className="col-6 col-sm-4 position-relative">
                  <div className="ratio ratio-16x9 border rounded overflow-hidden bg-dark" onClick={(e) => e.stopPropagation()}>
                    <video src={resolveServerUrl(asset.path)} controls className="w-100 h-100" />
                  </div>
                  <button
                    type="button"
                    title="Delete video"
                    className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0 m-1 p-0 d-flex align-items-center justify-content-center shadow-sm"
                    style={{ width: '24px', height: '24px', fontSize: '14px', lineHeight: 1, zIndex: 2 }}
                    onClick={(e) => removeExistingAsset(asset, 'video', e)}
                  >
                    ×
                  </button>
                </div>
              ))}

              {newVideoPreviews.map((item, index) => (
                <div key={`new-vid-${index}-${item.url}`} className="col-6 col-sm-4 position-relative">
                  <div className="ratio ratio-16x9 border border-primary rounded overflow-hidden bg-dark" onClick={(e) => e.stopPropagation()}>
                    <video src={item.url} controls className="w-100 h-100" />
                  </div>
                  <button
                    type="button"
                    title="Remove video"
                    className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0 m-1 p-0 d-flex align-items-center justify-content-center shadow-sm"
                    style={{ width: '24px', height: '24px', fontSize: '14px', lineHeight: 1, zIndex: 2 }}
                    onClick={(e) => removeNewFile(index, 'video', e)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
