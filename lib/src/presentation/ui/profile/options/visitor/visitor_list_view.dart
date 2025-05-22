import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/common_divider.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/widgets/widgets.dart';

import 'logic/visitor_list_bloc.dart';
import 'logic/visitor_list_event.dart';

class VisitorListScreen extends StatelessWidget {
  const VisitorListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => VisitorListBloc(userRepository: RepositoryProvider.of(context)),
      child: const _VisitorListView(),
    );
  }
}

class _VisitorListView extends StatelessWidget {
  const _VisitorListView();

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;

    bool showPlaceholders = context.select<VisitorListBloc, bool>(
      (value) => !value.state.loading && !value.state.hasData,
    );

    return Scaffold(
      appBar: CustomAppBar(
        title: context.localizations.visitorScreenTitle,
        action: [
          IconButton(
            onPressed: () => context.push('${context.currentPath}/visitor-entry'),
            icon: const Icon(Icons.add),
          ),
        ],
      ),
      body:
          showPlaceholders
              ? EmptyStateView<VisitorListBloc>(
                onRetry: () => context.read<VisitorListBloc>().add(const FetchVisitorList()),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.notifications, height: 200, fit: BoxFit.cover),
                    title: localizations.emptyVisitorTitle,
                    description: localizations.emptyVisitorDescription,
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<VisitorListBloc>().add(const RefreshVisitorList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<VisitorListBloc>().add(const LoadMoreVisitorList()),
                      child: Builder(
                        builder: (context) {
                          final visitors = context.select<VisitorListBloc, List<VisitorData>>(
                            (value) => value.state.data,
                          );

                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              _SliverVisitorList(
                                itemCount: visitors.length,
                                itemBuilder: (context, index) => _VisitorItemView(data: visitors[index]),
                              ),
                              Builder(
                                builder: (context) {
                                  final loading = context.select<VisitorListBloc, bool>((value) => value.state.loading);

                                  return SliverVisibility(
                                    visible: loading,
                                    sliver: SliverMainAxisGroup(
                                      slivers: <Widget>[
                                        if (visitors.isNotEmpty) const SliverGap(Spacing.normal),
                                        _SliverVisitorList(
                                          itemCount: 10,
                                          itemBuilder: (context, index) => const _VisitorItemShimmer(),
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

class _SliverVisitorList extends StatelessWidget {
  const _SliverVisitorList({required this.itemCount, required this.itemBuilder});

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

class _VisitorItemView extends StatelessWidget {
  const _VisitorItemView({required this.data});

  final VisitorData data;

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
                      Text(data.fullName, style: context.textTheme.titleMedium),
                      CommonDivider(paddingSize: Spacing.xSmall, color: colorScheme.outline.applyOpacity(0.1)),
                      iconTextRow(
                        icon: Icons.phone,
                        text: data.mobileNumber,
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.info_outline,
                        text: data.purposeOfVisit,
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.directions_car,
                        text: '${data.vehicleType} - ${data.vehicleNumber}',
                        color: colorScheme.primary,
                        textColor: colorScheme.onSurfaceVariant,
                      ),
                      iconTextRow(
                        icon: Icons.access_time,
                        text: data.dateTime.toLocalString(),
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

class _VisitorItemShimmer extends StatelessWidget {
  const _VisitorItemShimmer();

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
