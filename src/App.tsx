import { useState, useRef, useEffect } from 'react';
import './App.css';

// Types for detection results
interface Detection {
  score: number;
  label: string;
  box: {
    xmin: number;
    ymin: number;
    xmax: number;
    ymax: number;
  };
}

function App() {
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgDimensions, setImgDimensions] = useState({ width: 0, height: 0, naturalWidth: 0, naturalHeight: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const onImgLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const target = event.currentTarget;
    setImgDimensions({
      width: target.clientWidth,
      height: target.clientHeight,
      naturalWidth: target.naturalWidth,
      naturalHeight: target.naturalHeight
    });
  };

  useEffect(() => {
    const handleResize = () => {
      if (imgRef.current) {
        setImgDimensions({
          width: imgRef.current.clientWidth,
          height: imgRef.current.clientHeight,
          naturalWidth: imgRef.current.naturalWidth,
          naturalHeight: imgRef.current.naturalHeight
        });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const getScaledBox = (box: Detection['box']) => {
    if (!imgDimensions.width || !imgDimensions.naturalWidth) return {};

    const scaleX = imgDimensions.width / imgDimensions.naturalWidth;
    const scaleY = imgDimensions.height / imgDimensions.naturalHeight;

    return {
      left: box.xmin * scaleX,
      top: box.ymin * scaleY,
      width: (box.xmax - box.xmin) * scaleX,
      height: (box.ymax - box.ymin) * scaleY,
    };
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.classList.add('active');
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.classList.remove('active');
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.classList.remove('active');
    const file = event.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file');
      return;
    }

    setImage(file);
    setError(null);
    setDetections([]);

    // Create preview
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    // Upload to backend
    await detectObjects(file);
  };

  const detectObjects = async (file: File) => {
    setIsLoading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('http://localhost:8000/detect', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Error: ${response.statusText}`);
      }

      const data = await response.json();
      setDetections(data.detections);
    } catch (err: any) {
      console.error(err);
      setError('Failed to detect objects. Ensure the backend is running.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1>AI Vision Detect</h1>
        <p>Upload an image to instantly identify objects with state-of-the-art AI.</p>
      </header>

      <main className="main-content">
        {/* Left Column: Upload */}
        <div className="upload-section">
          <div
            className="upload-card"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="dropzone">
              <svg className="icon-upload" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <h3>Drop your image here</h3>
              <p className="text-secondary">or click to browse</p>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept="image/*"
                style={{ display: 'none' }}
              />
              <button
                className="btn-select"
                onClick={() => fileInputRef.current?.click()}
              >
                Select Image
              </button>
            </div>
            {error && <div className="error-message" style={{ color: 'red', marginTop: '1rem' }}>{error}</div>}
          </div>

          {/* Stats / Instructions could go here */}
          {!image && (
            <div style={{ marginTop: '2rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
              <p>Supported formats: JPG, PNG, WEBP</p>
            </div>
          )}
        </div>

        {/* Right Column: Results */}
        <div className="results-section">
          {(previewUrl || isLoading) && (
            <div className="results-card">
              {isLoading && (
                <div className="loading-overlay">
                  <div className="spinner"></div>
                  <p>Analyzing image...</p>
                </div>
              )}

              <div className="image-container">
                {previewUrl && (
                  <img
                    ref={imgRef}
                    src={previewUrl}
                    alt="Preview"
                    className="preview-image"
                    onLoad={onImgLoad}
                  />
                )}

                {/* Overlay Bounding Boxes */}
                {detections.map((det, index) => (
                  <div
                    key={index}
                    className="bounding-box"
                    title={`${det.label} (${Math.round(det.score * 100)}%)`}
                    style={getScaledBox(det.box)}
                  >
                    <span className="box-label">
                      {det.label} {Math.round(det.score * 100)}%
                    </span>
                  </div>
                ))}
              </div>

              {detections.length > 0 && (
                <div className="tags-container">
                  {detections.map((det, idx) => (
                    <div key={idx} className="tag">
                      {det.label}
                      <span>{Math.round(det.score * 100)}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!previewUrl && !isLoading && (
            <div className="results-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '300px', opacity: 0.5 }}>
              <p>Results will appear here</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
