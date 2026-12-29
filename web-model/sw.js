self.addEventListener("push", (event) => {
  const { desk, ticket } = event.data.json();
  if (!/^[a-f0-9-]{36}$/.test(desk) || !Number.isInteger(ticket)) return;
  event.waitUntil(
    self.registration.showNotification(
      "Your turn · A" + String(ticket).padStart(3, "0"),
      {
        body: "Please go to the service desk.",
        tag: "queueiq-" + desk,
        data: desk,
        icon: "/icon.svg",
      },
    ),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/#join/" + event.notification.data));
});
