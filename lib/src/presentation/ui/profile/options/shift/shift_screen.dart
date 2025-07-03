import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shift/logic/shift_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shift/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/shift_state.dart';

class ShiftModel {
  final String time;
  final String address;

  const ShiftModel({required this.time, required this.address});
}

class ShiftArgument {
  final bool isShowLeading;

  const ShiftArgument({this.isShowLeading = false});
}

class ShiftScreen extends StatelessWidget {
  const ShiftScreen({super.key, required this.args});

  final ShiftArgument args;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => ShiftBloc(
            const ShiftState(),
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: _ShiftScreen(isShowLeading: args.isShowLeading),
    );
  }
}

class _ShiftScreen extends StatefulWidget {
  const _ShiftScreen({required this.isShowLeading});

  final bool isShowLeading;

  @override
  State<_ShiftScreen> createState() => _ShiftScreenState();
}

class _ShiftScreenState extends State<_ShiftScreen> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<ShiftBloc, List<GuardShiftData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final state = context.read<ShiftBloc>().state;
    final l10n = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: l10n.shift, showLeading: widget.isShowLeading),
      body:
          (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<ShiftBloc>(
                  loadingWidget: ListView.separated(
                    padding: PaddingValue.large,
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const GuardShiftItemShimmer(),
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                  ),
                  onRetry: () => context.read<ShiftBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: l10n.noShiftListFound,
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<ShiftBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<ShiftBloc>().add(const LoadMorePaginationList()),
                      child: Builder(
                        builder: (context) {
                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              VisitorSiteList(
                                itemCount: list.length,
                                itemBuilder: (context, index) {
                                  return GuardShiftItemView(
                                    data: list[index],
                                    onTapViewInfo:
                                        () => context.push('${context.currentPath}/shift-details', extra: list[index]),
                                  );
                                },
                              ),

                              /// Pagination loader
                              Builder(
                                builder: (context) {
                                  final loading = context.select<ShiftBloc, bool>((value) => value.state.loading);
                                  final reachAtEnd = context.select<ShiftBloc, bool>((value) => value.state.reachAtEnd);
                                  final showLoaderMore = loading && !reachAtEnd && list.isNotEmpty;
                                  return SliverVisibility(
                                    visible: showLoaderMore,
                                    sliver: const SliverMainAxisGroup(
                                      slivers: [
                                        SliverPadding(
                                          padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                          sliver: SliverToBoxAdapter(child: LoadingIndicator()),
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
