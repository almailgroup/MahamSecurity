import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/logic/task_details_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/logic/task_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/task_details_event.dart';

class TaskDetailsView extends StatelessWidget {
  final TaskDetailsArgs? args;

  const TaskDetailsView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<TaskDetailsBloc>(
      create: (context) => TaskDetailsBloc(
        const TaskDetailsState(),
        loadingHandler: LoadingDialogHandler(context: context),
        taskRepository: RepositoryProvider.of(context),
        args: args,
      ),
      child: const _TaskDetailsView(),
    );
  }
}

class _TaskDetailsView extends StatefulWidget {
  const _TaskDetailsView();

  @override
  State<_TaskDetailsView> createState() => _TaskDetailsViewState();
}

class _TaskDetailsViewState extends State<_TaskDetailsView> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<TaskDetailsBloc, List<ScheduleTaskResponse>>((value) => value.state.data);
    final state = context.read<TaskDetailsBloc>().state;
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    return Scaffold(
      appBar: CustomAppBar(title: localizations.taskDetails),
      body: (list.isEmpty || state.loading)
          ? SafeArea(
              child: EmptyStateView<TaskDetailsBloc>(
                loadingWidget: ListView.separated(
                  separatorBuilder: (context, index) {
                    return const Gap(Spacing.large);
                  },
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 14),
                  itemCount: 20,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) => const TaskDetailsShimmer(),
                ),
                onRetry: () => context.read<TaskDetailsBloc>().add(const FetchPaginationList()),
                placeholder: EmptyDataView(
                  icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                  title: localizations.noTaskDetailsFound,
                ),
              ),
            )
          : RefreshIndicator(
              displacement: mediaQueryPadding.top + Spacing.small,
              onRefresh: () {
                context.read<TaskDetailsBloc>().add(const RefreshPaginationList());
                return Future.value();
              },
              child: LoadMoreListener(
                onScrollToEnd: () => context.read<TaskDetailsBloc>().add(const LoadMorePaginationList()),
                child: SafeArea(
                  child: CustomScrollView(
                    slivers: [
                      const SliverGap(Spacing.normal),
                      SliverTaskList(
                        itemCount: list.length,
                        itemBuilder: (context, index) => TaskDetailsItemView(
                          data: list[index],
                          onDeleteTap: () {
                            onDeleteScheduleTask(
                              context,
                              onTap: () {
                                context.pop();
                                context.read<TaskDetailsBloc>().add(
                                  DeleteScheduleTaskDetails(list[index].id ?? '', () {
                                    showSuccessMessage(
                                      context: context,
                                      content: localizations.taskDetailDeleteSuccessfully,
                                    );
                                  }),
                                );
                              },
                            );
                          },
                        ),
                      ),
                      SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                    ],
                  ),
                ),
              ),
            ),
    );
  }
}
