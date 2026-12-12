/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    const interviewHost = [{ type: "host", value: "interview.canyoubuildit.com" }];
    const practiceRoot = "/interview-practice";
    const assets = ["/index.html", "/styles.css", "/app.js", "/cases.mjs", "/mark.svg", "/case-art.svg", "/sql/:path*", "/python/:path*"];
    return {
      beforeFiles: [
        { source: "/", has: interviewHost, destination: practiceRoot + "/index.html" },
        ...assets.map(source => ({ source, has: interviewHost, destination: practiceRoot + source })),
      ],
      afterFiles: [
        { source: "/the-call", destination: "/the-call/index.html" },
        { source: "/amex-platinum-tracker", destination: "/amex-platinum-tracker/index.html" },
        {
          source: "/interest-boards",
          destination: "/interest-boards/index.html",
        },
      ],
      fallback: [],
    };
  },
};
export default nextConfig;
