import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';

import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import 'package:security_saas/src/presentation/ui/profile/options/task/task_skip_reason.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/attach_notes_document_view.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class EmployeeTaskDetailsArgs {
  final ScheduleTaskResponse data;
  final void Function(ScheduleTaskResponse) onTaskUpdated;
  final VoidCallback onRefreshList;

  const EmployeeTaskDetailsArgs({
    required this.data,
    required this.onTaskUpdated,
    required this.onRefreshList,
  });
}

class EmployeeTaskDetailsView extends StatefulWidget {
  const EmployeeTaskDetailsView({super.key, required this.args});

  final EmployeeTaskDetailsArgs args;

  @override
  State<EmployeeTaskDetailsView> createState() => _EmployeeTaskDetailsViewState();
}

class _EmployeeTaskDetailsViewState extends State<EmployeeTaskDetailsView> {
  late ScheduleTaskResponse _taskData;
  int _selectedAttemptIndex = 0;

  @override
  void initState() {
    super.initState();
    _taskData = widget.args.data;
    final attempts = _taskData.attempts ?? [];
    _selectedAttemptIndex = attempts.isNotEmpty ? attempts.length - 1 : 0;
  }

  bool _showUpdateButton(BuildContext context) {
    if (_taskData.status == TasksStatus.completed || _taskData.status == TasksStatus.cancel) {
      return false;
    }
    if (hasTaskSkipReason(_taskData.skipReason)) return false;
    final isIncomplete = _taskData.deadlineAt?.isBefore(DateTime.now()) ?? false;
    if (isIncomplete) return false;
    if (_isCompanyAssignedGuardTask(context)) return false;
    return true;
  }

  /// A site supervisor can complete a task assigned to them. A task the company
  /// assigned to a guard is view-only.
  bool _isCompanyAssignedGuardTask(BuildContext context) {
    final userData = RepositoryProvider.of<UserRepository>(context).getCurrentUser();
    final userType = UserType.fromValue(userData?.userType);
    if (userType != UserType.siteSupervisor) return false;
    final task = _taskData.task;
    if (task == null) return false;
    return !task.isSiteAssignee;
  }

  Future<void> _onUpdateTaskPressed() async {
    final userData = RepositoryProvider.of<UserRepository>(context).getCurrentUser();
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final requiresCheckIn = userType == UserType.guard || userType == UserType.siteSupervisor;

    if (requiresCheckIn) {
      final isCheckedIn = DependencyHelper.instance<LocalStorageService>().isGuardCheckIn ?? false;
      if (!isCheckedIn) {
        showErrorMessage(
          context: context,
          content: context.localizations.toChangeTaskStatusPleaseEnsureYouHaveCheckedIn,
        );
        return;
      }
    }

    final result = await Navigator.push<dynamic>(
      context,
      MaterialPageRoute<dynamic>(
        builder: (context) => AttachNotesDocumentsView(
          args: AttachDocumentArgs(
            taskId: _taskData.id,
            notes: _taskData.note,
            scheduledTaskDocuments: _taskData.scheduledTaskDocuments,
            status: _taskData.status?.value,
            hasExistingNotes: _taskData.notes?.isNotEmpty == true,
          ),
        ),
      ),
    );

    if (!mounted || result == null) return;
    
    if (result is ScheduleTaskResponse) {
      setState(() {
        _taskData = result;
        final attempts = _taskData.attempts ?? [];
        _selectedAttemptIndex = attempts.isNotEmpty ? attempts.length - 1 : 0;
      });
      widget.args.onTaskUpdated(result);
    } else if (result == true) {
      widget.args.onRefreshList();
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
        appBar: CustomAppBar(title: localizations.taskDetails),
        bottomNavigationBar: _showUpdateButton(context)
            ? BottomButtonView(
                child: ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed: _onUpdateTaskPressed,
                  child: Text(
                    localizations.updateTask,
                    style: TextStyle(color: context.colorScheme.onPrimary),
                  ),
                ),
              )
            : null,
        body: SingleChildScrollView(
          padding: const EdgeInsets.all(Spacing.large),
          child: TaskLogsItemView(
            data: _taskData,
            isDetail: true,
            selectedAttemptIndex: _selectedAttemptIndex,
            onAttemptSelected: (index) {
              setState(() {
                _selectedAttemptIndex = index;
              });
            },
          ),
        ),
      );
  }
}
