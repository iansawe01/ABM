"use client";

import { useState } from "react";
import styles from "./supervisor-capture.module.css";

export type SupervisorCapturedPoint = {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  capturedAt: string;
  isSample: boolean;
};

type Props = {
  captures: [SupervisorCapturedPoint | null, SupervisorCapturedPoint | null];
  onChange: (
    captures: [SupervisorCapturedPoint | null, SupervisorCapturedPoint | null],
  ) => void;
  onBack: () => void;
  onUseCoordinates: (
    captures: [SupervisorCapturedPoint, SupervisorCapturedPoint],
  ) => void;
};

const samplePoints: [SupervisorCapturedPoint, SupervisorCapturedPoint] = [
  {
    latitude: 37.78342,
    longitude: -122.40918,
    accuracyMeters: 5.2,
    capturedAt: "Sample point",
    isSample: true,
  },
  {
    latitude: 37.79066,
    longitude: -122.40271,
    accuracyMeters: 6.1,
    capturedAt: "Sample point",
    isSample: true,
  },
];

const pointNames = ["Target A", "Target B"] as const;

function formatCoordinate(point: SupervisorCapturedPoint) {
  return `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`;
}

function geolocationErrorMessage(error: GeolocationPositionError) {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "Location permission was denied. Allow location access in your browser or device settings, then try again.";
    case error.POSITION_UNAVAILABLE:
      return "Your current position is unavailable. Check location services or use a sample point for this demo.";
    case error.TIMEOUT:
      return "GPS lookup timed out. Try again from a place with a clearer view of the sky.";
    default:
      return "Could not read the current position. Try again or use a sample point for this demo.";
  }
}

export default function SupervisorCapture({
  captures,
  onChange,
  onBack,
  onUseCoordinates,
}: Props) {
  const [captureError, setCaptureError] = useState("");
  const [isCapturingIndex, setIsCapturingIndex] = useState<number | null>(null);
  const completedCount = captures.filter((capture) => capture !== null).length;
  const nextIndex = captures.findIndex((capture) => capture === null);
  const isComplete = captures[0] !== null && captures[1] !== null;

  function savePoint(index: number, point: SupervisorCapturedPoint) {
    const updated: [SupervisorCapturedPoint | null, SupervisorCapturedPoint | null] = [
      ...captures,
    ];
    updated[index] = point;
    onChange(updated);
    setCaptureError("");
  }

  function captureDevicePoint(index: number) {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setCaptureError(
        "Geolocation is unavailable in this browser. You can still use sample points.",
      );
      return;
    }

    setCaptureError("");
    setIsCapturingIndex(index);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        savePoint(index, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: position.coords.accuracy,
          capturedAt: new Date(position.timestamp).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          }),
          isSample: false,
        });
        setIsCapturingIndex(null);
      },
      (error) => {
        setCaptureError(geolocationErrorMessage(error));
        setIsCapturingIndex(null);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 20_000,
      },
    );
  }

  function captureWithSample(index: number) {
    savePoint(index, samplePoints[index]);
  }

  function handleUseCoordinates() {
    const [first, second] = captures;
    if (first && second) {
      onUseCoordinates([first, second]);
    }
  }

  return (
    <div className={styles.capturePage}>
      <button className={styles.backButton} onClick={onBack} type="button">
        <span aria-hidden="true">←</span> Back to dashboard
      </button>

      <div className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>SUPERVISOR WORKSPACE · GPS SETUP</div>
          <h1>Capture target locations</h1>
          <p>
            Record the two points that field users will be assigned to visit.
          </p>
        </div>
        <span className={styles.deviceBadge}>
          <span /> Supervisor device · Foreground GPS
        </span>
      </div>

      <div className={styles.notice}>
        <span className={styles.noticeIcon}>i</span>
        <p>
          These captures set assignment targets. They are separate from a field
          user&apos;s visit captures and stay in this browser session.
        </p>
      </div>

      <div className={styles.captureLayout}>
        <section className={styles.captureCard} aria-label="Capture target coordinates">
          <div className={styles.progressHeader}>
            <div>
              <span className={styles.progressEyebrow}>TWO-POINT ASSIGNMENT</span>
              <h2>Capture each target</h2>
            </div>
            <span className={styles.progressCount}>{completedCount} / 2</span>
          </div>
          <div className={styles.progressTrack}>
            <span style={{ width: `${completedCount * 50}%` }} />
          </div>

          <div className={styles.pointList}>
            {pointNames.map((name, index) => {
              const point = captures[index];
              return (
                <article className={styles.pointCard} key={name}>
                  <div className={styles.pointNumber}>{String(index + 1).padStart(2, "0")}</div>
                  <div className={styles.pointContent}>
                    <div className={styles.pointTitleRow}>
                      <strong>{name}</strong>
                      <span className={point ? styles.capturedPill : styles.waitingPill}>
                        <i />
                        {point ? (point.isSample ? "Sample point" : "Captured") : "Waiting"}
                      </span>
                    </div>
                    {point ? (
                      <>
                        <code>{formatCoordinate(point)}</code>
                        <span className={styles.pointMeta}>
                          Accuracy ±{point.accuracyMeters?.toFixed(1) ?? "—"} m
                          <span>·</span>
                          {point.capturedAt}
                        </span>
                      </>
                    ) : (
                      <span className={styles.pointHint}>
                        Stand at the target, then capture its current GPS position.
                      </span>
                    )}
                  </div>
                  {point ? (
                    <button
                      className={styles.recaptureButton}
                      disabled={isCapturingIndex !== null}
                      onClick={() => captureDevicePoint(index)}
                      type="button"
                    >
                      Capture again
                    </button>
                  ) : null}
                </article>
              );
            })}
          </div>

          {!isComplete ? (
            <div className={styles.captureActions}>
              <button
                className={styles.primaryButton}
                disabled={nextIndex < 0 || isCapturingIndex !== null}
                onClick={() => captureDevicePoint(nextIndex)}
                type="button"
              >
                <span className={styles.gpsGlyph}><i /></span>
                {isCapturingIndex === nextIndex
                  ? "Reading GPS position…"
                  : `Capture ${pointNames[nextIndex]}`}
                <span className={styles.buttonArrow}>→</span>
              </button>
              <button
                className={styles.sampleButton}
                disabled={nextIndex < 0 || isCapturingIndex !== null}
                onClick={() => captureWithSample(nextIndex)}
                type="button"
              >
                Use a sample GPS point
              </button>
            </div>
          ) : (
            <div className={styles.readyPanel}>
              <div>
                <strong>Both target points are ready</strong>
                <span>Use them to prefill a new assignment.</span>
              </div>
              <button
                className={styles.primaryButton}
                onClick={handleUseCoordinates}
                type="button"
              >
                Use coordinates in assignment
                <span className={styles.buttonArrow}>→</span>
              </button>
            </div>
          )}

          <div className={styles.captureError} aria-live="polite">{captureError}</div>
        </section>

        <aside className={styles.sideCard}>
          <div className={styles.previewTitle}>
            <div>
              <span className={styles.progressEyebrow}>TARGET OVERVIEW</span>
              <h2>Two-point route</h2>
            </div>
            <span className={styles.previewCount}>2 targets</span>
          </div>
          <div className={styles.mapPreview}>
            <div className={styles.mapFieldA} />
            <div className={styles.mapFieldB} />
            <div className={styles.mapWater} />
            <div className={styles.mapRoad} />
            <div className={`${styles.mapPin} ${styles.mapPinA}`}><span>A</span></div>
            <div className={`${styles.mapPin} ${styles.mapPinB}`}><span>B</span></div>
            <span className={styles.mapNorth}>N ↑</span>
            <span className={styles.mapLabel}>ILLUSTRATIVE PREVIEW</span>
          </div>
          <p className={styles.mapNote}>
            Map imagery is not connected yet. Captured GPS values will prefill the
            assignment form.
          </p>
          <div className={styles.capturePrivacy}>
            <span>i</span>
            <p>
              Location is requested only when you tap capture. No coordinates
              leave this browser prototype.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
