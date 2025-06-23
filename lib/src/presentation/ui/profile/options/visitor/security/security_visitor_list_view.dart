import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import '../logic/visitor_list_bloc.dart';
import '../logic/visitor_list_event.dart';

class SecurityVisitorListView extends StatelessWidget {
  const SecurityVisitorListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => VisitorListBloc(
            const VisitorListState(),
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _SecurityVisitorListView(),
    );
  }
}

class _SecurityVisitorListView extends StatelessWidget {
  const _SecurityVisitorListView();

  @override
  Widget build(BuildContext context) {
    final list = context.select<VisitorListBloc, List<VisitorData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final state = context.read<VisitorListBloc>().state;
    final localizations = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.visitorScreenTitle),
      body:
          (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<VisitorListBloc>(
                  loadingWidget: ListView.separated(
                    padding: PaddingValue.large,
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const VisitorItemShimmer(),
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                  ),
                  onRetry: () => context.read<VisitorListBloc>().add(const FetchPaginationList()),
                  placeholder: SafeArea(
                    minimum: const EdgeInsets.all(Spacing.xLarge),
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                      title: localizations.noVisitorFound,
                      description: localizations.addVisitorUsingBottomRightButton,
                    ),
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<VisitorListBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<VisitorListBloc>().add(const LoadMorePaginationList()),
                      child: Builder(
                        builder: (context) {
                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              VisitorSiteList(
                                itemCount: list.length,
                                itemBuilder: (context, index) {
                                  return VisitorItemView(
                                    data: list[index],
                                    onTapEdit: () {
                                      context
                                          .push(
                                            '${context.currentPath}/visitor-entry',
                                            extra: AddVisitorArgs(
                                              moduleType: VisitorType.edit.value,
                                              purpose: list[index].purpose,
                                              notes: list[index].notes,
                                              mobile: list[index].mobile,
                                              name: list[index].name,
                                              checkOut: list[index].checkOut,
                                              checkIn: list[index].checkIn,
                                              vehicleNo: list[index].vehicleNo,
                                              visitorId: list[index].id,
                                            ),
                                          )
                                          .then((value) {
                                            if (value == true && context.mounted) {
                                              return context.read<VisitorListBloc>().add(const RefreshPaginationList());
                                            }
                                          });
                                    },
                                    onTapDelete: () {
                                      onDeleteSite(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.read<VisitorListBloc>().add(
                                            DeleteVisitor(list[index].id, () {
                                              showSuccessMessage(
                                                context: context,
                                                content: localizations.visitorDeletedSuccessfully,
                                              );
                                            }),
                                          );
                                        },
                                      );
                                    },
                                  );
                                },
                              ),

                              /// Pagination loader
                              Builder(
                                builder: (context) {
                                  final loading = context.select<VisitorListBloc, bool>((value) => value.state.loading);
                                  final reachAtEnd = context.select<VisitorListBloc, bool>(
                                    (value) => value.state.reachAtEnd,
                                  );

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
      floatingActionButton: CommonFloatingButton(
        onPressed: () async {
          final value = await context.read<VisitorListBloc>().getRunningSchedule();
          if (value?.site?.id != null && context.mounted) {
            context
                .push(
                  '${context.currentPath}/visitor-entry',
                  extra: AddVisitorArgs(
                    moduleType: VisitorType.add.value,
                    visitorId: value?.site?.id,
                    checkIn: DateTime.now().toLocal(),
                    checkOut: DateTime.now().toLocal(),
                  ),
                )
                .then((value) {
                  if (value == true && context.mounted) {
                    return context.read<VisitorListBloc>().add(const RefreshPaginationList());
                  }
                });
          } else if (context.mounted) {
            showErrorMessage(
              context: context,
              content: AppLocalizations.of(context).pleaseScheduleYourAssignmentBeforeAddingAVisitor,
            );
          }
        },
      ),
    );
  }
}
