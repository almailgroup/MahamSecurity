import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/data/data.dart';

class DeleteGuardTypeList extends PaginationListEvent {
  const DeleteGuardTypeList(this.id,this.callback);

  final String id;
  final VoidCallback callback;
}

class ActiveDeActiveGuardTypeList extends PaginationListEvent {
  const ActiveDeActiveGuardTypeList(this.id, this.index);

  final String id;
  final int index;
}

class AddGuardType extends PaginationListEvent {
  final GuardType guardType;
  final ProgressStatus<bool>? loadingStatus;

  const AddGuardType({required this.guardType, required this.loadingStatus});
}

class UpdateGuardType extends PaginationListEvent {
  final List<GuardType> guardTypeList;

  const UpdateGuardType({required this.guardTypeList});
}

class SaveGuardType extends PaginationListEvent {
  final GuardType guardType;
  final int? index;
  final ProgressStatus<bool>? loadingStatus;

  const SaveGuardType({required this.guardType, this.index, this.loadingStatus});
}
