import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native";

import { errorMessageKey } from "@/lib/api";
import { colors, spacing } from "@/theme";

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
}: {
  query: UseInfiniteQueryResult<InfiniteData<PageShape<T>>>;
  renderItem: (item: T) => ReactElement;
  empty: ReactElement;
  header?: ReactElement;
}) {
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => renderItem(item)}
      contentContainerStyle={{ padding: spacing.screenX, gap: spacing.sm + 4, paddingBottom: spacing.xl }}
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
          <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.md }} />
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
