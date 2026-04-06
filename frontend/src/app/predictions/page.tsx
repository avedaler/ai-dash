"use client";

import PredictionsPanel from "@/components/predictions/PredictionsPanel";
import PageHeader from "@/components/ui/PageHeader";

export default function PredictionsPage() {
  return (
    <div>
      <PageHeader
        title="Predictions"
        description="Probability-weighted forecasts — track scenarios, drivers, and decision triggers"
      />
      <PredictionsPanel />
    </div>
  );
}
