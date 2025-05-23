import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/guard_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/widgets/widgets.dart';


class GuardListScreen extends StatelessWidget {
  const GuardListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => GuardListBloc(userRepository: RepositoryProvider.of(context)),
      child: const _GuardListView(),
    );
  }
}

class _GuardListView extends StatelessWidget {
  const _GuardListView();

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;

    bool showPlaceholders = context.select<GuardListBloc, bool>(
      (value) => !value.state.loading && !value.state.hasData,
    );

    return Scaffold(
      appBar: CustomAppBar(
        title: 'Guard List',
        action: [
          IconButton(
            onPressed: () => context.push('${context.currentPath}/guard-entry'),
            icon: const Icon(Icons.add),
          ),
        ],
      ),
      body:
          showPlaceholders
              ? EmptyStateView<GuardListBloc>(
                onRetry: () => context.read<GuardListBloc>().add(const FetchGuardList()),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.notifications, height: 200, fit: BoxFit.cover),
                    title: localizations.emptyGuardTitle,
                    description: localizations.emptyGuardDescription,
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<GuardListBloc>().add(const RefreshGuardList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<GuardListBloc>().add(const LoadMoreGuardList()),
                      child: Builder(
                        builder: (context) {
                          final visitors = context.select<GuardListBloc, List<GuardData>>(
                            (value) => value.state.data,
                          );

                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              _SliverGuardList(
                                itemCount: visitors.length,
                                itemBuilder: (context, index) => _GuardItemView(data: visitors[index]),
                              ),
                              Builder(
                                builder: (context) {
                                  final loading = context.select<GuardListBloc, bool>((value) => value.state.loading);

                                  return SliverVisibility(
                                    visible: loading,
                                    sliver: SliverMainAxisGroup(
                                      slivers: <Widget>[
                                        if (visitors.isNotEmpty) const SliverGap(Spacing.normal),
                                        _SliverGuardList(
                                          itemCount: 10,
                                          itemBuilder: (context, index) => const _GuardItemShimmer(),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                            ],
                          );
                        },
                      ),
                    ),
                  ),
                ),
              ),
    );
  }
}

class _SliverGuardList extends StatelessWidget {
  const _SliverGuardList({required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      // minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class _GuardItemView extends StatelessWidget {
  const _GuardItemView({required this.data});

  final GuardData data;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
          child: CommonCard(
            padding: PaddingValue.medium,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: Spacing.normal,
              children: [
                CircleAvatar(
                  radius: 30,
                  backgroundColor: Colors.blueAccent,
                  child: SvgImageFromAsset.square(SvgIcons.visitor, size: 24, color: colorScheme.surface),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(data.name, style: context.textTheme.titleMedium),
                      CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                      iconTextRow(
                        icon: Icons.phone,
                        text: data.mobile,
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.info_outline,
                        text: data.language,
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.height,
                        text: data.height,
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.access_time,
                        text: data.joinDate,
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _GuardItemShimmer extends StatelessWidget {
  const _GuardItemShimmer();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: CommonCard(
            child: ListTile(
              leading: IconShimmer(),
              titleAlignment: ListTileTitleAlignment.titleHeight,
              title: TextShimmer(),
              subtitle: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  TextShimmer(width: 100),
                  Gap(4),
                  TextShimmer(width: 140),
                  Gap(4),
                  TextShimmer(width: 120),
                  Gap(4),
                  TextShimmer(width: 120),
                  Gap(4),
                  TextShimmer(width: 120),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
