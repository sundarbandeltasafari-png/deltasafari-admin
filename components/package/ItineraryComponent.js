"use client";

import React from "react";
import EditorTinyMCE from "../blogs/EditorTinyMCE";
import { safeDecodeText } from "@/libs/decodeHelper";

export default function ItineraryComponent({ days = [], setDays }) {

  // --- Change Handlers ---
  const handleFieldChange = (index, field, value) => {
    setDays((prev) =>
      prev.map((day, idx) => (idx === index ? { ...day, [field]: value } : day))
    );
  };

  // Handle roadmap waypoint text updates
  const handleRoadmapStopChange = (dayIndex, stopIndex, value) => {
    setDays((prev) =>
      prev.map((day, idx) => {
        if (idx !== dayIndex) return day;
        const currentRoadmap = Array.isArray(day.roadmap) ? [...day.roadmap] : [];
        currentRoadmap[stopIndex] = value;
        return { ...day, roadmap: currentRoadmap };
      })
    );
  };

  // Add waypoint to a specific day
  const addRoadmapStop = (dayIndex) => {
    setDays((prev) =>
      prev.map((day, idx) => {
        if (idx !== dayIndex) return day;
        const currentRoadmap = Array.isArray(day.roadmap) ? [...day.roadmap] : [];
        currentRoadmap.push("");
        return { ...day, roadmap: currentRoadmap };
      })
    );
  };

  // Remove waypoint from a specific day
  const removeRoadmapStop = (dayIndex, stopIndex) => {
    setDays((prev) =>
      prev.map((day, idx) => {
        if (idx !== dayIndex) return day;
        const currentRoadmap = Array.isArray(day.roadmap) ? day.roadmap.filter((_, i) => i !== stopIndex) : [];
        return { ...day, roadmap: currentRoadmap };
      })
    );
  };

  const addDay = () => {
    setDays((prev) => [
      ...prev,
      {
        dayNumber: prev.length + 1,
        title: "",
        roadmap: ["Start Location", "End Location"],
        details: ""
      }
    ]);
  };

  const removeDay = (index) => {
    setDays((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((d, i) => ({ ...d, dayNumber: i + 1 }))
    );
  };


  return (
    <div className="container my-5 p-4 rounded shadow-sm" style={{ maxWidth: "1100px" }}>
      <div className="border-bottom pb-3 mb-4 d-flex justify-content-between align-items-center">
        <div>
          <h5 className="fw-bold text-dark m-0">Itinerary Creation</h5>
          <small className="text-muted">Manage structured trip routes, transit roadmaps, and rich text descriptions.</small>
        </div>
        <button type="button" className="btn btn-primary fw-semibold" onClick={addDay}>+ Add New Day</button>
      </div>

      <div>

        {days.map((item, dIdx) => {
          const dayNum = item.dayNumber || item.day_number || (dIdx + 1);
          const roadmapStops = Array.isArray(item.roadmap) ? item.roadmap : [];
          const safeTitle = safeDecodeText(item.title);
          const safeDetails = safeDecodeText(item.details);

          return (
          <div key={item.id || dIdx} className="card mb-5 shadow-sm border border-secondary border-opacity-25 mt-3">

            {/* Day Title Block */}
            <div className="card-header bg-primary bg-opacity-10 d-flex justify-content-between align-items-center py-2 px-3">
              <span className="fw-bold text-primary fs-5">Day {dayNum} Setup</span>
              {days.length > 1 && (
                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeDay(dIdx)}>Remove Day</button>
              )}
            </div>

            <div className="card-body bg-white">
              <div className="row g-3 mb-4">
                <div className="col-md-12">
                  <label className="form-label fw-semibold small text-uppercase text-muted">Day Heading Focus</label>
                  <input
                    type="text" className="form-control" placeholder="e.g., Cochin to Munnar Drive"
                    value={safeTitle} onChange={(e) => handleFieldChange(dIdx, "title", e.target.value)} required
                  />
                </div>
              </div>

              {/* ROADMAP ROUTE BUILDER */}
              <div className="bg-light p-3 rounded mb-4 border border-dashed">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <label className="form-label fw-bold m-0 text-dark" style={{ fontSize: "14px" }}>
                    📍 Map Route Stops & Waypoints (In order)
                  </label>
                  <button type="button" className="btn btn-xs btn-secondary px-2 py-1 text-xs" style={{ fontSize: "11px" }} onClick={() => addRoadmapStop(dIdx)}>
                    + Add Stop
                  </button>
                </div>

                {/* Inputs for Route Stops */}
                <div className="row g-2 align-items-center mb-3">
                  {roadmapStops.map((stop, sIdx) => {
                    const safeStop = safeDecodeText(stop);
                    return (
                    <div key={sIdx} className="col-md-3">
                      <div className="input-group input-group-sm">
                        <span className="input-group-text bg-white text-secondary small fw-bold">{sIdx + 1}</span>
                        <input
                          type="text" className="form-control form-control-sm" placeholder="Location name"
                          value={safeStop} onChange={(e) => handleRoadmapStopChange(dIdx, sIdx, e.target.value)} required
                        />
                        {roadmapStops.length > 2 && (
                          <button type="button" className="btn btn-outline-danger" onClick={() => removeRoadmapStop(dIdx, sIdx)}>&times;</button>
                        )}
                      </div>
                    </div>
                  );
                  })}
                </div>

                {/* VISUAL MAP PREVIEW (Renders immediately inside Admin UI) */}
                <div className="mt-2 bg-white p-2 rounded border border-light">
                  <span className="text-muted fw-semibold d-block mb-1" style={{ fontSize: "11px", letterSpacing: "0.5px" }}>LIVE ROADMAP PREVIEW:</span>
                  <div className="d-flex align-items-center flex-wrap gap-2 py-1">
                    {roadmapStops.map((stop, sIdx) => {
                      const safeStop = safeDecodeText(stop);
                      return (
                      <React.Fragment key={sIdx}>
                        <span className="badge bg-primary px-2.5 py-1.5 fw-medium rounded-pill shadow-xs">
                          {safeStop || `Stop ${sIdx + 1}`}
                        </span>
                        {sIdx < roadmapStops.length - 1 && (
                          <span className="text-secondary fw-bold" style={{ fontSize: "13px" }}>➔</span>
                        )}
                      </React.Fragment>
                    );
                    })}
                  </div>
                </div>
              </div>

              {/* DETAIL TEXT ACTIONS */}
              <div>
                <label className="form-label fw-semibold small text-uppercase text-muted">Detailed Itinerary Contents</label>
                <EditorTinyMCE handleEditorChange={(content) => handleFieldChange(dIdx, "details", content)} value={safeDetails} />
              </div>
            </div>
          </div>
        );
        })}

      </div>
    </div>
  );
}