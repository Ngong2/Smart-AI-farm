import { useState } from 'react';
import { FiImage, FiUpload, FiX } from 'react-icons/fi';
import { useDropzone } from 'react-dropzone';
import './farmer-tools.css';

const acceptedPhotos = { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'] };
const maxPhotoSize = 5 * 1024 * 1024;

export default function ToolPhotoInput({ subject, photo, onSelect, disabled }) {
  const [error, setError] = useState('');
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: acceptedPhotos,
    maxSize: maxPhotoSize,
    multiple: false,
    disabled,
    onDrop: ([file], rejected) => {
      if (file) {
        setError('');
        onSelect(file);
      } else if (rejected.length) {
        const tooLarge = rejected.some(({ errors }) => errors.some(({ code }) => code === 'file-too-large'));
        setError(tooLarge ? 'Choose a photo no larger than 5 MB.' : 'Choose one JPG or PNG photo.');
      }
    },
  });

  return (
    <div className="farmer-tool-stack">
      <div {...getRootProps({
        role: 'button',
        'aria-label': (photo ? 'Replace ' : 'Choose ') + subject + ' photo',
        'aria-disabled': disabled || undefined,
        className: 'farmer-upload' + (isDragActive ? ' is-dragging' : ''),
      })}>
        <input {...getInputProps({ 'aria-label': subject + ' photo file' })} />
        {photo ? (
          <img src={photo.url} alt={'Selected ' + subject + ' photo'} className="farmer-upload-preview" />
        ) : (
          <>
            <span className="farmer-tool-icon"><FiUpload aria-hidden="true" /></span>
            <strong>{isDragActive ? 'Drop the photo here' : 'Choose a ' + subject + ' photo'}</strong>
            <small>JPG or PNG, up to 5 MB</small>
          </>
        )}
      </div>
      {photo && (
        <div className="farmer-tool-actions">
          <span className="farmer-tool-filename"><FiImage aria-hidden="true" /> <span>{photo.file.name}</span></span>
          <button type="button" className="workspace-button workspace-secondary" disabled={disabled} onClick={() => { setError(''); onSelect(null); }}>
            <FiX aria-hidden="true" /> Remove
          </button>
        </div>
      )}
      {error && <p className="farmer-tool-error" role="alert">{error}</p>}
    </div>
  );
}
