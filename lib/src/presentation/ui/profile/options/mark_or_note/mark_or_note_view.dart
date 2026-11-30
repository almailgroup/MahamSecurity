import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/notes.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/mark_or_note/logic/mark_or_note_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/mark_or_note/logic/mark_or_note_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/mark_or_note/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'add_mark_or_note/add_mark_or_note_view.dart';
import 'logic/mark_or_note_bloc.dart';

class MarkOrNoteView extends StatelessWidget {
  const MarkOrNoteView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) {
        final bloc = MarkOrNoteBloc(
          const MarkOrNoteState(),
          guardRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
        );
        if (bloc.state.data.isEmpty) {
          bloc.add(const FetchPaginationList());
        }
        return bloc;
      },
      child: const _MarkOrNoteView(),
    );
  }
}

class _MarkOrNoteView extends StatefulWidget {
  const _MarkOrNoteView();

  @override
  State<_MarkOrNoteView> createState() => _MarkOrNoteViewState();
}

class _MarkOrNoteViewState extends State<_MarkOrNoteView> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<MarkOrNoteBloc, List<NoteResponse>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final state = context.read<MarkOrNoteBloc>().state;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).markOrNote),
      floatingActionButton: CommonFloatingButton(
        onPressed: () => context
            .push('${context.currentPath}/add-mark-or-note', extra: AddMarkOrNoteArgs(moduleType: NotesType.add.value))
            .then((value) {
              if (value == true && context.mounted) {
                context.read<MarkOrNoteBloc>().add(const RefreshPaginationList());
              }
            }),
      ),
      body: (list.isEmpty || state.loading)
          ? SafeArea(
              child: EmptyStateView<MarkOrNoteBloc>(
                loadingWidget: ListView.separated(
                  padding: PaddingValue.large,
                  itemCount: 20,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) => const MarkOrNoteShimmer(),
                  separatorBuilder: (context, index) {
                    return const Gap(Spacing.large);
                  },
                ),
                onRetry: () => context.read<MarkOrNoteBloc>().add(const FetchPaginationList()),
                placeholder: EmptyDataView(
                  icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                  title: localizations.noMarkOrNoteListFound,
                  description: localizations.addNoteDes,
                ),
              ),
            )
          : SafeArea(
              top: false,
              child: Scrollbar(
                child: RefreshIndicator(
                  displacement: mediaQueryPadding.top + Spacing.small,
                  onRefresh: () {
                    context.read<MarkOrNoteBloc>().add(const RefreshPaginationList());
                    return Future.value();
                  },
                  child: LoadMoreListener(
                    onScrollToEnd: () => context.read<MarkOrNoteBloc>().add(const LoadMorePaginationList()),
                    child: CustomScrollView(
                      slivers: [
                        SliverNoteList(
                          itemCount: list.length,
                          itemBuilder: (context, index) => MarkOrNoteContainer(
                            onTapEdit: () {
                              final args = AddMarkOrNoteArgs(
                                moduleType: NotesType.edit.value,
                                noteId: list[index].id,
                                title: list[index].title,
                                description: list[index].description,
                                date: list[index].date?.convertUtcToZone(timezone, 'yyyy-MM-dd'),
                              );
                              context.push('${context.currentPath}/add-mark-or-note', extra: args).then((value) {
                                if (value == true && context.mounted) {
                                  context.read<MarkOrNoteBloc>().add(const RefreshPaginationList());
                                }
                              });
                            },
                            onTapDelete: () => onDeleteMarkOrNote(
                              context,
                              onTap: () {
                                context.pop();
                                context.read<MarkOrNoteBloc>().add(
                                  DeleteNoteData(list[index].id, () {
                                    showSuccessMessage(
                                      context: context,
                                      content: localizations.noteDeletedSuccessfully,
                                    );
                                  }),
                                );
                              },
                            ),
                            data: list[index],
                          ),
                        ),
                        Builder(
                          builder: (context) {
                            final loading = context.select<MarkOrNoteBloc, bool>((value) => value.state.loading);
                            final reachAtEnd = context.select<MarkOrNoteBloc, bool>((value) => value.state.reachAtEnd);

                            final showLoaderMore = loading && !reachAtEnd && list.isNotEmpty;

                            return SliverVisibility(
                              visible: showLoaderMore,
                              sliver: const SliverMainAxisGroup(
                                slivers: [
                                  SliverPadding(
                                    padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                    sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                ),
              ),
            ),
    );
  }
}
