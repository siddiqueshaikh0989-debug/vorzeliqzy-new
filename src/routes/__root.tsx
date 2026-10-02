import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { PlanProvider } from "../lib/entitlements";
import { WorkspaceProvider } from "../lib/workspace";
import { ActivityProvider } from "../lib/activity";
import { MarketplaceProvider } from "../lib/marketplace/context";
import { AccountProvider } from "../lib/account/context";
import { CreatorHubProvider } from "../lib/creator-hub/context";
import { NotificationsProvider } from "../lib/notifications/context";
import { SearchProvider } from "../lib/search/context";
import { JobsProvider } from "../lib/jobs/context";
import { PaymentsProvider } from "../lib/payments/context";
import { CollaborationProvider } from "../lib/collaboration/context";
import { GrowthProvider } from "../lib/growth/context";
import { CharacterRuntimeProvider } from "../lib/assistant/character";
import { AssistantRuntimeProvider } from "../lib/assistant/runtime";
import { ErrorBoundary } from "../components/ErrorBoundary";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Vorzeliqzy — Edit. Create. Post. Free." },
      {
        name: "description",
        content:
          "Vorzeliqzy is a mobile video editor with free AI captions, AI voices, a voice changer and watermark-free 1080p export.",
      },
      { name: "theme-color", content: "#12141c" },
      { property: "og:title", content: "Vorzeliqzy — Edit. Create. Post. Free." },
      {
        property: "og:description",
        content: "Pro video editing plus free AI creator tools on your phone.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=DM+Sans:wght@400;500;700&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <PlanProvider>
        <WorkspaceProvider>
          <ActivityProvider>
            <AccountProvider>
              <MarketplaceProvider>
                <CreatorHubProvider>
                  <NotificationsProvider>
                    <SearchProvider>
                      <JobsProvider>
                        <PaymentsProvider>
                          <CollaborationProvider>
                            <GrowthProvider>
                              {/* ONE assistant runtime for the whole app: the character
                                  controller (state + emotion) plus the persistent
                                  assistant runtime (conversation + context + pipeline).
                                  Mounted here so AppShell routes AND editor routes
                                  share the same single runtime. */}
                              <CharacterRuntimeProvider>
                                <AssistantRuntimeProvider>
                                  <ErrorBoundary>
                                    {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
                                    <Outlet />
                                  </ErrorBoundary>
                                </AssistantRuntimeProvider>
                              </CharacterRuntimeProvider>
                            </GrowthProvider>
                          </CollaborationProvider>
                        </PaymentsProvider>
                      </JobsProvider>
                    </SearchProvider>
                  </NotificationsProvider>
                </CreatorHubProvider>
              </MarketplaceProvider>
            </AccountProvider>
          </ActivityProvider>
        </WorkspaceProvider>
      </PlanProvider>
    </QueryClientProvider>
  );
}
