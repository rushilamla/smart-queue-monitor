import { demoHistory, parseDemand, forecast, waitForecast } from "./forecast";
self.onmessage = ({ data }) => {
  try {
    if (data.mode === "wait")
      self.postMessage({ wait: waitForecast(data.csv) });
    else {
      const history = data.csv == null ? demoHistory() : parseDemand(data.csv);
      self.postMessage({
        demand: forecast(history),
        end: history.start + history.counts.length * 300000,
        days: history.counts.length / 288,
      });
    }
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "Unable to train.",
    });
  }
};
