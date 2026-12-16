import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { useSideGutters } from "@/lib/layout";
import { errorMessageKey } from "@/lib/api";
import { colors, spacing } from "@/theme";

import { Spinner } from "./Spinner";
import { ErrorState, LoadingState } from "./StateViews";

type PageShape<T> = { items: T[]; nextCursor: string | null };

/**
 * Cursor-paginated list for weak connections: 20 rows per page, more on scroll,
 * pull-to-refresh, and its own loading / error / empty states.
 */
export function InfiniteList<T extends { id: string }>({
  query,
  renderItem,
  empty,
  header,
  columns = 1,
  bottomInset = 0,
  maxWidth,
}: {
  query: UseInfiniteQueryResult<InfiniteData<PageShape<T>>>;
  renderItem: (item: T) => ReactElement;
  empty: ReactElement;
  header?: ReactElement;
  /** Grid columns (e.g. 2 for photo cards). */
  columns?: number;
  /** Extra space at the end, e.g. so a floating button never covers the last row. */
  bottomInset?: number;
  /** Widest the column gets (default MAX_CONTENT_WIDTH); the staff desktop passes more. */
  maxWidth?: number;
}) {
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const gutters = useSideGutters(undefined, maxWidth);
  return (
    <FlatList
      // iOS: inset the content above the floating native tab bar so the last rows
      // can scroll clear of it (Android already lays out content above the bar).
      contentInsetAdjustmentBehavior="automatic"
      key={`cols-${columns}`}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? { gap: spacing.sm + 4 } : undefined}
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => renderItem(item)}
      contentContainerStyle={{
        paddingTop: spacing.screenX,
        ...gutters,
        gap: spacing.sm + 4,
        paddingBottom: spacing.xl + bottomInset,
      }}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={{ marginBottom: spacing.xs }}
      ListEmptyComponent={
        query.isPending ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState messageKey={errorMessageKey(query.error)} onRetry={() => void query.refetch()} />
        ) : (
          empty
        )
      }
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <View style={{ alignItems: "center", marginVertical: spacing.md }}>
            <Spinner size={36} stroke={4} />
          </View>
        ) : query.isError && items.length > 0 ? (
          <ErrorState messageKey={errorMessageKey(query.error)} onRetry={() => void query.fetchNextPage()} />
        ) : (
          <View />
        )
      }
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
      }}
      onEndReachedThreshold={0.4}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => void query.refetch()}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
      keyboardShouldPersistTaps="handled"
    />
  );
}
