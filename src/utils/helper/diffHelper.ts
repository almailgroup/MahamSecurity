export const getDifferencesValue = (oldObj: any, newObj: any): Record<string, { old: any; new: any }> => {
    const differences: Record<string, { old: any; new: any }> = {};
    
    // Get all unique keys from both objects
    const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);
    
    for (const key of allKeys) {
        const oldValue = oldObj[key];
        const newValue = newObj[key];
        
        // Compare values and add to differences if they're different
        if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
            differences[key] = {
                old: oldValue,
                new: newValue
            };
        }
    }
    console.log(allKeys, differences);
    
    return differences;
};

export const describeChanges = (differences: Record<string, { old: any; new: any }>): string => {
    const changes: string[] = [];
    
    for (const [key, { old, new: newValue }] of Object.entries(differences)) {
        const formattedKey = key.replace(/([A-Z])/g, ' $1').toLowerCase();
        changes.push(`${formattedKey} changed from "${old}" to "${newValue}"`);
    }
    console.log('differences', differences);
    
    
    return changes.join(', ');
}; 

export async function getDifferencesStatus(oldData: any, newData: any) {
  const diff: any = {};
  if ("status" in oldData && "status" in newData) {
    if (oldData.status !== newData.status) {
      diff.status = { oldValue: oldData.status, newValue: newData.status };
    }
  }
    console.log('diff', diff);
    
  return diff;
}

export function describeStatusChanges(differences: any) {
  let changeDescriptions: string[] = [];
  for (const [key, value] of Object.entries(differences)) {
    const { oldValue, newValue } = value as { oldValue: any; newValue: any };
    if (key === "status") {
      const statusMap: { [key: number]: string } = {
        2: "inactive",
        1: "active",
      };
      changeDescriptions.push(
        `Status changed from ${statusMap[oldValue]} to ${statusMap[newValue]}`
      );
    } else {
      changeDescriptions.push(`${key} changed from ${oldValue} to ${newValue}`);
    }
  }
  console.log('changeDescriptions', changeDescriptions);
    
  return changeDescriptions.join(", ");
}